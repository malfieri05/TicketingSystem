import { auth } from "@/auth";
import {
  executeAddComment,
  executeCreateTicket,
  parseTicketType,
  type ActionContext,
  type AddCommentPayload,
  type CreateTicketPayload,
} from "@/lib/chat-actions";
import { prisma } from "@/lib/db";
import { z } from "zod";
import type { TicketType } from "@prisma/client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ExecuteSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_ticket"),
    payload: z.object({
      title: z.string().min(1).max(200),
      type: z.string().optional(),
      description: z.string().optional(),
      priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
    }),
  }),
  z.object({
    action: z.literal("add_comment"),
    payload: z.object({
      ticketId: z.string().min(1),
      body: z.string().min(1),
    }),
  }),
]);

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = ExecuteSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid request", details: parsed.error.flatten().formErrors?.[0] },
      { status: 400 }
    );
  }

  if (!prisma?.ticket || !prisma?.pendingUndo) {
    return Response.json(
      {
        error:
          "Database models are not ready. Run `npx prisma generate` and restart the server.",
      },
      { status: 503 }
    );
  }

  const ctx: ActionContext = {
    userId: session.user.id,
    role: session.user.role ?? "REQUESTER",
    prisma,
  };

  try {
    if (parsed.data.action === "create_ticket") {
      const p = parsed.data.payload as CreateTicketPayload;
      const type = (p.type ? parseTicketType(p.type) : "MAINTENANCE") as TicketType;
      const { ticketId } = await executeCreateTicket(ctx, {
        title: p.title,
        type,
        description: p.description,
        priority: p.priority,
      });
      const pendingUndo = await prisma.pendingUndo.create({
        data: {
          userId: session.user.id,
          actionType: "create_ticket",
          resourceId: ticketId,
        },
      });
      await prisma.pendingUndo.deleteMany({
        where: { userId: session.user.id, id: { not: pendingUndo.id } },
      });
      return Response.json({
        success: true,
        answer: `Ticket created: "${p.title}". You can open it from the dashboard.`,
        undoToken: pendingUndo.id,
        ticketId,
      });
    }

    const p = parsed.data.payload as AddCommentPayload;
    const { commentId } = await executeAddComment(ctx, p);
    const pendingUndo = await prisma.pendingUndo.create({
      data: {
        userId: session.user.id,
        actionType: "add_comment",
        resourceId: commentId,
      },
    });
    await prisma.pendingUndo.deleteMany({
      where: { userId: session.user.id, id: { not: pendingUndo.id } },
    });
    return Response.json({
      success: true,
      answer: "Comment added.",
      undoToken: pendingUndo.id,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Action failed";
    const isServerError =
      typeof message === "string" &&
      (message.includes("undefined") || message.includes("reading"));
    return Response.json(
      {
        error: isServerError
          ? "Something went wrong while running that action. Please try again."
          : message,
      },
      { status: isServerError ? 500 : 400 }
    );
  }
}
