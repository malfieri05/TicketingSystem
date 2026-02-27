import "server-only";
import type { PrismaClient } from "@prisma/client";

export type ChatContext = {
  userId: string;
  role: string;
  prisma: PrismaClient;
};

/** Read-only tool results are serializable for the chat response. */
export type ToolResult = {
  summary: string;
  data?: unknown;
};

/**
 * Get tickets where a step is IN_PROGRESS and assigned to the current user.
 */
export async function getMyTasks(ctx: ChatContext): Promise<ToolResult> {
  const steps = await ctx.prisma.ticketStep.findMany({
    where: { assigneeId: ctx.userId, status: "IN_PROGRESS" },
    include: {
      ticket: {
        include: {
          requester: { select: { name: true, email: true } },
          location: { select: { name: true } },
          steps: { orderBy: { stepOrder: "asc" }, select: { id: true, stepName: true, status: true } },
        },
      },
    },
  });
  const tickets = Array.from(new Map(steps.map((s) => [s.ticket.id, s.ticket])).values());
  const count = tickets.length;
  if (count === 0) {
    return { summary: "You have no tasks waiting on you right now.", data: [] };
  }
  const list = tickets
    .slice(0, 15)
    .map(
      (t) =>
        `• ${t.title} (${t.steps.filter((s) => s.status === "DONE").length}/${t.steps.length} steps)`
    )
    .join("\n");
  return {
    summary: `You have ${count} task(s) waiting on you:\n${list}${count > 15 ? `\n... and ${count - 15} more.` : ""}`,
    data: tickets.slice(0, 15).map((t) => ({ id: t.id, title: t.title })),
  };
}

/**
 * Get tickets with optional filter: active | completed | all. Respects role (requester sees own; staff/admin see all).
 */
export async function getTickets(
  ctx: ChatContext,
  params: { filter?: "active" | "completed" | "all"; limit?: number }
): Promise<ToolResult> {
  const limit = Math.min(params.limit ?? 20, 50);
  const isStaffOrAdmin = ctx.role === "STAFF" || ctx.role === "ADMIN";
  const whereActive = isStaffOrAdmin
    ? { status: { not: "RESOLVED" as const } }
    : { requesterId: ctx.userId, status: { not: "RESOLVED" as const } };
  const whereCompleted = isStaffOrAdmin
    ? { status: "RESOLVED" as const }
    : { requesterId: ctx.userId, status: "RESOLVED" as const };

  if (params.filter === "completed") {
    const tickets = await ctx.prisma.ticket.findMany({
      where: whereCompleted,
      take: limit,
      orderBy: { resolvedAt: "desc" },
      include: {
        requester: { select: { name: true } },
        location: { select: { name: true } },
        steps: { select: { status: true } },
      },
    });
    const count = tickets.length;
    const total = await ctx.prisma.ticket.count({ where: whereCompleted });
    const list = tickets
      .map((t) => `• ${t.title} (${t.steps.filter((s) => s.status === "DONE").length}/${t.steps.length})`)
      .join("\n");
    return {
      summary: `There ${total === 1 ? "is" : "are"} ${total} completed ticket(s). Showing up to ${count}:\n${list}`,
      data: { total, tickets: tickets.map((t) => ({ id: t.id, title: t.title })) },
    };
  }

  if (params.filter === "active") {
    const tickets = await ctx.prisma.ticket.findMany({
      where: whereActive,
      take: limit,
      orderBy: { updatedAt: "desc" },
      include: {
        requester: { select: { name: true } },
        location: { select: { name: true } },
        steps: { select: { status: true, stepName: true } },
      },
    });
    const total = await ctx.prisma.ticket.count({ where: whereActive });
    const list = tickets
      .map((t) => {
        const current = t.steps.find((s) => s.status === "IN_PROGRESS");
        return `• ${t.title}${current ? ` — ${current.stepName}` : ""}`;
      })
      .join("\n");
    return {
      summary: `There ${total === 1 ? "is" : "are"} ${total} active ticket(s). Showing up to ${tickets.length}:\n${list}`,
      data: { total, tickets: tickets.map((t) => ({ id: t.id, title: t.title })) },
    };
  }

  const [active, completed] = await Promise.all([
    ctx.prisma.ticket.count({ where: whereActive }),
    ctx.prisma.ticket.count({ where: whereCompleted }),
  ]);
  return {
    summary: `Active: ${active}. Completed: ${completed}.`,
    data: { active, completed },
  };
}

/**
 * Get one ticket by id (full read access; permission to view is enforced elsewhere if needed).
 */
export async function getTicketDetail(
  ctx: ChatContext,
  params: { ticketId: string }
): Promise<ToolResult> {
  const ticket = await ctx.prisma.ticket.findUnique({
    where: { id: params.ticketId },
    include: {
      requester: { select: { name: true, email: true } },
      assignee: { select: { name: true, email: true } },
      location: { select: { name: true } },
      steps: { orderBy: { stepOrder: "asc" }, include: { assignee: { select: { name: true } } } },
    },
  });
  if (!ticket) {
    return { summary: "That ticket was not found.", data: null };
  }
  const stepLines = ticket.steps
    .map(
      (s) =>
        `  ${s.stepOrder}. ${s.stepName}: ${s.status}${s.assignee ? ` (${s.assignee.name})` : ""}`
    )
    .join("\n");
  return {
    summary: `Ticket: ${ticket.title}\nStatus: ${ticket.status}. Priority: ${ticket.priority}.\nSteps:\n${stepLines}`,
    data: { id: ticket.id, title: ticket.title, status: ticket.status },
  };
}

/**
 * Get recent notifications for the current user.
 */
export async function getNotifications(
  ctx: ChatContext,
  params: { unreadOnly?: boolean; limit?: number }
): Promise<ToolResult> {
  const limit = Math.min(params.limit ?? 10, 30);
  const notifications = await ctx.prisma.notification.findMany({
    where: { userId: ctx.userId, ...(params.unreadOnly ? { readAt: null } : {}) },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { id: true, message: true, readAt: true, createdAt: true, ticketId: true },
  });
  const unread = await ctx.prisma.notification.count({
    where: { userId: ctx.userId, readAt: null },
  });
  const list = notifications.map((n) => `• ${n.message}`).join("\n");
  return {
    summary: `You have ${unread} unread notification(s). Recent:\n${list || "None."}`,
    data: { unread, notifications },
  };
}
