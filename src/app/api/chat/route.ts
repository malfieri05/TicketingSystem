import { auth } from "@/auth";
import { answerFromKnowledgeBase } from "@/lib/ai-assistant";
import { detectIntent, toAllowedHref } from "@/lib/chat-intent";
import {
  getMyTasks,
  getNotifications,
  getTicketDetail,
  getTickets,
} from "@/lib/chat-tools";
import { prisma } from "@/lib/db";
import { z } from "zod";

const ChatRequestSchema = z.object({
  message: z.string().min(2).max(2000),
  context: z
    .object({
      currentPage: z.string().optional(),
      ticketId: z.string().optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = ChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const { message, context } = parsed.data;
  const intent = detectIntent(message, { ticketId: context?.ticketId });
  const ctx = {
    userId: session.user.id,
    role: session.user.role ?? "REQUESTER",
    prisma,
  };

  // Phase B: action proposals and clarifying questions
  if (intent.tool === "create_ticket") {
    if (intent.clarify) {
      return Response.json({
        answer: intent.clarify,
        mode: "clarify",
        type: "clarify",
      });
    }
    const params = intent.params as { title: string; type?: string; description?: string };
    return Response.json({
      type: "action_proposal",
      action: "create_ticket",
      summary: `Create a ticket: "${params.title}"${params.type ? ` (type: ${params.type})` : ""}.`,
      payload: {
        title: params.title,
        type: params.type,
        description: params.description ?? "Created via AI assistant.",
      },
    });
  }
  if (intent.tool === "add_comment") {
    if (intent.clarify) {
      return Response.json({
        answer: intent.clarify,
        mode: "clarify",
        type: "clarify",
      });
    }
    const params = intent.params as { ticketId: string; body: string };
    return Response.json({
      type: "action_proposal",
      action: "add_comment",
      summary: `Add a comment to this ticket: "${params.body.slice(0, 60)}${params.body.length > 60 ? "…" : ""}".`,
      payload: { ticketId: params.ticketId, body: params.body },
    });
  }

  let answer: string;
  let sources: string[] = [];
  let navigation: string | null = null;

  if (intent.tool === "knowledge_base") {
    const result = answerFromKnowledgeBase(message);
    answer = result.answer;
    sources = result.sources;
    // No navigation for KB-only
  } else {
    try {
      let result;
      switch (intent.tool) {
        case "get_my_tasks":
          result = await getMyTasks(ctx);
          break;
        case "get_tickets":
          result = await getTickets(ctx, intent.params);
          break;
        case "get_ticket_detail":
          result = await getTicketDetail(ctx, intent.params);
          break;
        case "get_notifications":
          result = await getNotifications(ctx, intent.params);
          break;
        default:
          result = { summary: "I couldn't process that request." };
      }
      answer = result.summary;
      if (intent.navigation) {
        navigation = toAllowedHref(intent.navigation);
      }
    } catch (err) {
      console.error("[chat] tool error:", err);
      answer = "Something went wrong while fetching that information. Please try again.";
    }
  }

  return Response.json({
    answer,
    sources: sources.length ? sources : undefined,
    mode: intent.tool === "knowledge_base" ? "knowledge-base" : "tools",
    navigation: navigation ?? undefined,
  });
}
