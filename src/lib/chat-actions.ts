import "server-only";
import type { PrismaClient, StepStatus, TicketType } from "@prisma/client";
import { getStepsForType } from "@/lib/workflows";

export type ActionContext = {
  userId: string;
  role: string;
  prisma: PrismaClient;
};

const TICKET_TYPES: TicketType[] = [
  "MAINTENANCE",
  "HR_NEW_HIRE",
  "HR_TERMINATION",
  "HR_PAY_CHANGE",
  "MARKETING",
];

function parseTicketType(s: string): TicketType {
  const n = s.toLowerCase().replace(/\s+/g, "_");
  if (n.includes("hr") && n.includes("hire")) return "HR_NEW_HIRE";
  if (n.includes("hr") && n.includes("term")) return "HR_TERMINATION";
  if (n.includes("pay")) return "HR_PAY_CHANGE";
  if (n.includes("market")) return "MARKETING";
  return "MAINTENANCE";
}

export type CreateTicketPayload = {
  title: string;
  type?: TicketType;
  description?: string;
  priority?: "LOW" | "MEDIUM" | "HIGH";
  locationId?: string | null;
};

/**
 * Execute create_ticket. Caller must have validated payload. Returns ticket id.
 */
export async function executeCreateTicket(
  ctx: ActionContext,
  payload: CreateTicketPayload
): Promise<{ ticketId: string }> {
  if (!ctx.prisma?.ticket) {
    throw new Error("Database is not ready. Please refresh and try again.");
  }
  const type = payload.type ?? "MAINTENANCE";
  const stepDefs = getStepsForType(type);
  const stepsCreate = stepDefs.map((s, i) => ({
    stepOrder: i + 1,
    stepName: s.name,
    status: (i === 0 ? "IN_PROGRESS" : "PENDING") as StepStatus,
  }));

  const ticket = await ctx.prisma.ticket.create({
    data: {
      type,
      title: payload.title.trim(),
      description: (payload.description ?? "Created via AI assistant.").trim(),
      priority: payload.priority ?? "MEDIUM",
      locationId: payload.locationId ?? null,
      requesterId: ctx.userId,
      status: "IN_PROGRESS",
      steps: { create: stepsCreate },
    },
  });
  return { ticketId: ticket.id };
}

/**
 * Undo create_ticket by deleting the ticket (cascade removes steps, etc.).
 */
export async function undoCreateTicket(
  ctx: ActionContext,
  ticketId: string
): Promise<void> {
  await ctx.prisma.ticket.deleteMany({
    where: { id: ticketId, requesterId: ctx.userId },
  });
}

export type AddCommentPayload = {
  ticketId: string;
  body: string;
};

/**
 * Execute add_comment. Caller must verify user can comment on the ticket.
 */
export async function executeAddComment(
  ctx: ActionContext,
  payload: AddCommentPayload
): Promise<{ commentId: string }> {
  if (!ctx.prisma?.ticket || !ctx.prisma?.comment) {
    throw new Error("Database is not ready. Please refresh and try again.");
  }
  const ticket = await ctx.prisma.ticket.findUnique({
    where: { id: payload.ticketId },
    select: { requesterId: true, assigneeId: true },
  });
  if (!ticket) throw new Error("Ticket not found");
  const canComment =
    ctx.role === "ADMIN" ||
    ctx.role === "STAFF" ||
    ticket.requesterId === ctx.userId ||
    ticket.assigneeId === ctx.userId;
  if (!canComment) throw new Error("You cannot comment on this ticket");

  const comment = await ctx.prisma.comment.create({
    data: {
      ticketId: payload.ticketId,
      authorId: ctx.userId,
      body: payload.body.trim(),
    },
  });
  return { commentId: comment.id };
}

/**
 * Undo add_comment by deleting the comment.
 */
export async function undoAddComment(
  ctx: ActionContext,
  commentId: string
): Promise<void> {
  await ctx.prisma.comment.deleteMany({
    where: { id: commentId, authorId: ctx.userId },
  });
}

export { parseTicketType, TICKET_TYPES };
