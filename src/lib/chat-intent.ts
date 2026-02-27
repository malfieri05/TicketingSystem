/**
 * Deterministic intent detection for Phase A: map user message to a read-only tool
 * and optional navigation. No LLM required.
 */

const ALLOWED_NAV_PATHS = [
  "/dashboard",
  "/dashboard/notifications",
  "/dashboard/tickets/new",
] as const;

/** Path with optional query (e.g. list=my-tasks). */
export type NavIntent = {
  path: string;
  query?: Record<string, string>;
};

export type ChatContext = { ticketId?: string };

export type ToolIntent =
  | { tool: "get_my_tasks"; params: {}; navigation?: NavIntent }
  | { tool: "get_tickets"; params: { filter?: "active" | "completed" | "all"; limit?: number }; navigation?: NavIntent }
  | { tool: "get_ticket_detail"; params: { ticketId: string }; navigation?: NavIntent }
  | { tool: "get_notifications"; params: { unreadOnly?: boolean; limit?: number }; navigation?: NavIntent }
  | {
      tool: "create_ticket";
      params: { title?: string; type?: string; description?: string };
      clarify?: string;
    }
  | {
      tool: "add_comment";
      params: { ticketId?: string; body?: string };
      clarify?: string;
    }
  | { tool: "knowledge_base"; params: {} };

function normalize(msg: string): string {
  return msg.toLowerCase().trim().replace(/\s+/g, " ");
}

/** Extract ticket id from message: "open ticket abc123" or "ticket abc123" or "show ticket #xyz". */
function extractTicketId(message: string): string | null {
  const normalized = normalize(message);
  const match = normalized.match(/(?:ticket|#)\s*([a-z0-9]{20,})/i) ?? normalized.match(/(?:open|show|view)\s+(?:ticket\s+)?([a-z0-9]+)/i);
  return match ? match[1].trim() : null;
}

/** CUIDs are 25 chars; avoid treating short words like "my" as ticket ids. */
const MIN_TICKET_ID_LENGTH = 20;

/** Parse title and optional type from "create ticket X" or "create ticket titled X, type Y". */
function parseCreateTicketMessage(message: string): { title?: string; type?: string } {
  const n = normalize(message);
  const createMatch = n.match(/(?:create\s+(?:a\s+)?ticket|new\s+ticket)\s*[:\-]?\s*(.+)/i);
  const rest = createMatch?.[1]?.trim();
  if (!rest || rest.length < 2) return {};
  const typeMatch = rest.match(/,?\s*type\s+(\w+(?:\s+\w+)?)\s*$/i);
  const typePart = typeMatch ? typeMatch[1].trim() : null;
  const titlePart = typeMatch ? rest.slice(0, rest.length - typeMatch[0].length).replace(/^,\s*|\s*,\s*$/g, "").trim() : rest;
  const title = titlePart
    .replace(/^titled\s+/i, "")
    .replace(/^title\s+/i, "")
    .trim();
  return { title: title || undefined, type: typePart || undefined };
}

/**
 * Returns which tool to run and optional navigation. Prefer first matching intent.
 * Pass context when on a ticket page so add_comment can use ticketId.
 */
export function detectIntent(message: string, context?: ChatContext): ToolIntent {
  const n = normalize(message);

  // My tasks / show my tasks — check before ticket id so "show my tasks" isn't parsed as ticket "my"
  if (
    /\b(my\s+tasks?|tasks?\s+(for\s+me|waiting|assigned\s+to\s+me)|what\s+do\s+i\s+need\s+to\s+do|show\s+my\s+tasks?)\b/.test(
      n
    )
  ) {
    return {
      tool: "get_my_tasks",
      params: {},
      navigation: { path: "/dashboard", query: { list: "my-tasks" } },
    };
  }

  if (/\b(completed|resolved|closed|done\s+tickets?|how\s+many\s+completed)\b/.test(n)) {
    return {
      tool: "get_tickets",
      params: { filter: "completed", limit: 15 },
      navigation: { path: "/dashboard", query: { list: "completed" } },
    };
  }

  if (
    /\b(active\s+tickets?|open\s+tickets?|all\s+tickets?|list\s+tickets?|show\s+tickets?|how\s+many\s+(active|tickets?))\b/.test(
      n
    )
  ) {
    return {
      tool: "get_tickets",
      params: { filter: "active", limit: 15 },
      navigation: { path: "/dashboard", query: { list: "all-active" } },
    };
  }

  if (
    /\b(notifications?|alerts?|unread|bell|what\s+did\s+i\s+miss)\b/.test(n)
  ) {
    return {
      tool: "get_notifications",
      params: { unreadOnly: /unread|bell/.test(n), limit: 10 },
      navigation: { path: "/dashboard/notifications" },
    };
  }

  // Create ticket (Phase B)
  if (/\b(create\s+(?:a\s+)?ticket|new\s+ticket)\b/i.test(message)) {
    const { title, type } = parseCreateTicketMessage(message);
    if (!title) {
      return { tool: "create_ticket", params: {}, clarify: "What should the ticket title be?" };
    }
    return { tool: "create_ticket", params: { title, type, description: "Created via AI assistant." } };
  }

  // Add comment (Phase B) — need ticketId from context and body from message
  if (/\b(add\s+comment|comment\s+(on\s+this\s+ticket)?|post\s+a\s+comment)\b/i.test(message)) {
    const bodyMatch = message.match(/(?:add\s+comment|comment(?:\s+on\s+this\s+ticket)?|post\s+a\s+comment)\s*[:\-]?\s*([\s\S]+)/i);
    const body = bodyMatch?.[1]?.trim();
    const ticketId = context?.ticketId;
    if (!ticketId) {
      return { tool: "add_comment", params: {}, clarify: "Open a ticket first, or tell me which ticket (e.g. \"add comment to ticket abc123\")." };
    }
    if (!body || body.length < 1) {
      return { tool: "add_comment", params: { ticketId }, clarify: "What should the comment say?" };
    }
    return { tool: "add_comment", params: { ticketId, body } };
  }

  // Open/show a specific ticket by id (only if id looks like a real CUID, not "my" etc.)
  const ticketIdFromMsg = extractTicketId(message);
  if (ticketIdFromMsg && ticketIdFromMsg.length >= MIN_TICKET_ID_LENGTH) {
    return {
      tool: "get_ticket_detail",
      params: { ticketId: ticketIdFromMsg },
      navigation: { path: `/dashboard/tickets/${ticketIdFromMsg}` },
    };
  }

  return { tool: "knowledge_base", params: {} };
}

/**
 * Build full path + searchParams for client-side navigation. Only allowlisted paths.
 */
export function toAllowedHref(nav: NavIntent): string | null {
  const path = nav.path.split("?")[0];
  const allowed =
    path === "/dashboard" ||
    path === "/dashboard/notifications" ||
    path === "/dashboard/tickets/new" ||
    /^\/dashboard\/tickets\/[a-z0-9]+$/i.test(path);
  if (!allowed) return null;
  const q = nav.query && Object.keys(nav.query).length
    ? "?" + new URLSearchParams(nav.query).toString()
    : "";
  return `${path}${q}`;
}
