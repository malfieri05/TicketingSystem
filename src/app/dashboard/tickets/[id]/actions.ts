"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { sendNotificationEmails } from "@/lib/email";
import { revalidatePath } from "next/cache";

export async function assignStepToMe(stepId: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Unauthorized" };

  const step = await prisma.ticketStep.findUnique({
    where: { id: stepId },
    include: { ticket: true },
  });
  if (!step || step.status !== "IN_PROGRESS") return { error: "Step not found or not active" };

  const role = session.user.role;
  if (role !== "ADMIN" && role !== "STAFF") return { error: "Only staff can assign steps" };

  await prisma.ticketStep.update({
    where: { id: stepId },
    data: { assigneeId: session.user.id },
  });
  await prisma.notification.create({
    data: {
      userId: session.user.id,
      ticketId: step.ticketId,
      stepId,
      message: `You assigned yourself to "${step.ticket.title}" (${step.stepName})`,
    },
  });
  revalidatePath(`/dashboard/tickets/${step.ticketId}`);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/notifications");
  return { ok: true };
}

export async function completeStep(stepId: string, notes?: string) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Unauthorized" };

  const step = await prisma.ticketStep.findUnique({
    where: { id: stepId },
    include: { ticket: true },
  });
  if (!step || step.status === "DONE") return { error: "Step not found or already done" };

  const role = session.user.role;
  const canComplete =
    role === "ADMIN" ||
    role === "STAFF" ||
    step.assigneeId === session.user.id;
  if (!canComplete) return { error: "You cannot complete this step" };

  const steps = await prisma.ticketStep.findMany({
    where: { ticketId: step.ticketId },
    orderBy: { stepOrder: "asc" },
  });
  const nextStep = steps.find((s) => s.stepOrder === step.stepOrder + 1);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? process.env.APP_URL ?? "http://localhost:3000";
  const ticketUrl = `${appUrl}/dashboard/tickets/${step.ticketId}`;

  const resolutionRecipientIds = new Set<string>();
  if (!nextStep) {
    if (step.ticket.requesterId) resolutionRecipientIds.add(step.ticket.requesterId);
    if (step.ticket.assigneeId) resolutionRecipientIds.add(step.ticket.assigneeId);
    for (const ticketStep of steps) {
      if (ticketStep.assigneeId) resolutionRecipientIds.add(ticketStep.assigneeId);
    }
    resolutionRecipientIds.delete(session.user.id);
  }

  const handoffRecipientIds = new Set<string>();
  if (nextStep) {
    if (step.ticket.requesterId && step.ticket.requesterId !== session.user.id) {
      handoffRecipientIds.add(step.ticket.requesterId);
    }
    if (nextStep.assigneeId && nextStep.assigneeId !== session.user.id) {
      handoffRecipientIds.add(nextStep.assigneeId);
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.ticketStep.update({
      where: { id: stepId },
      data: {
        status: "DONE",
        notes: notes ?? undefined,
        completedAt: new Date(),
        completedById: session.user!.id,
      },
    });

    if (nextStep) {
      await tx.ticketStep.update({
        where: { id: nextStep.id },
        data: { status: "IN_PROGRESS" },
      });

      // Notify requester that a workflow step completed.
      if (step.ticket.requesterId && step.ticket.requesterId !== session.user!.id) {
        await tx.notification.create({
          data: {
            userId: step.ticket.requesterId,
            ticketId: step.ticketId,
            stepId,
            message: `Step completed on "${step.ticket.title}": ${step.stepName}`,
          },
        });
      }

      if (nextStep.assigneeId) {
        if (nextStep.assigneeId !== session.user!.id) {
          await tx.notification.create({
            data: {
              userId: nextStep.assigneeId,
              ticketId: step.ticketId,
              stepId: nextStep.id,
              message: `"${step.ticket.title}" is ready for your action (${nextStep.stepName})`,
            },
          });
        }
      }
    } else {
      await tx.ticket.update({
        where: { id: step.ticketId },
        data: { status: "RESOLVED", resolvedAt: new Date() },
      });

      // Ticket is fully complete: notify requester + all assigned participants.
      for (const recipientId of resolutionRecipientIds) {
        await tx.notification.create({
          data: {
            userId: recipientId,
            ticketId: step.ticketId,
            message: `Ticket completed: "${step.ticket.title}"`,
          },
        });
      }
    }
  });

  const recipientIdsForEmail = nextStep ? Array.from(handoffRecipientIds) : Array.from(resolutionRecipientIds);
  if (recipientIdsForEmail.length > 0) {
    const recipients = await prisma.user.findMany({
      where: { id: { in: recipientIdsForEmail } },
      select: { id: true, email: true, name: true },
    });
    const recipientMap = new Map(recipients.map((recipient) => [recipient.id, recipient]));

    const emailPayloads = recipientIdsForEmail
      .map((id) => recipientMap.get(id))
      .filter((recipient): recipient is { id: string; email: string; name: string | null } => Boolean(recipient))
      .map((recipient) => {
        if (nextStep) {
          const isNextAssignee = nextStep.assigneeId === recipient.id;
          return {
            to: recipient.email,
            subject: isNextAssignee
              ? `Action needed: ${step.ticket.title}`
              : `Step completed: ${step.ticket.title}`,
            message: isNextAssignee
              ? `"${step.ticket.title}" is ready for your action (${nextStep.stepName}).`
              : `A step was completed on "${step.ticket.title}" (${step.stepName}).`,
            ticketUrl,
          };
        }

        return {
          to: recipient.email,
          subject: `Ticket completed: ${step.ticket.title}`,
          message: `Ticket completed: "${step.ticket.title}".`,
          ticketUrl,
        };
      });

    await sendNotificationEmails(emailPayloads);
  }

  revalidatePath(`/dashboard/tickets/${step.ticketId}`);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/notifications");
  return { ok: true };
}
