import "server-only";

type KnowledgeEntry = {
  id: string;
  title: string;
  keywords: string[];
  answer: string;
};

const KNOWLEDGE_BASE: KnowledgeEntry[] = [
  {
    id: "create-ticket",
    title: "Create a new ticket",
    keywords: ["create", "new", "ticket", "submit", "quick", "add"],
    answer:
      "To create a ticket, open Dashboard and click '+ Quick add' (or 'New ticket'). Choose the ticket type, add a clear title and details, then submit. The workflow steps are created automatically for that ticket type.",
  },
  {
    id: "workflow-steps",
    title: "How workflow steps work",
    keywords: ["workflow", "step", "progress", "subtask", "recruiter", "onboarding"],
    answer:
      "Each ticket type has ordered workflow steps. Only one step is active at a time (IN_PROGRESS). When a step is completed, the next step becomes active. The ticket is marked RESOLVED automatically when the final step is completed.",
  },
  {
    id: "assign-step",
    title: "Assigning and completing a step",
    keywords: ["assign", "complete", "step", "action", "assignee"],
    answer:
      "On a ticket detail page, the active step can be assigned and completed. Staff/Admin can assign active steps. The active assignee (or staff/admin) can complete the step. Add optional notes if needed before completing.",
  },
  {
    id: "notifications",
    title: "Notifications",
    keywords: ["notification", "bell", "alert", "read", "unread", "email"],
    answer:
      "Use the bell icon in the dashboard header to view unread notifications. You can mark individual notifications as read or mark all as read. Step handoffs and ticket completion events generate notifications automatically.",
  },
  {
    id: "dashboard-lists",
    title: "Dashboard list navigation",
    keywords: ["dashboard", "list", "active", "completed", "my", "tasks", "type"],
    answer:
      "The left sidebar groups ticket lists: All Active, My Tasks, Completed, and By Type. Select a list to filter the table view. This layout mirrors the previous Riser Fitness workflow but is cleaner and easier to scan.",
  },
  {
    id: "comments",
    title: "Comments and updates",
    keywords: ["comment", "update", "note", "conversation"],
    answer:
      "Open any ticket and use the Comments section to post updates, questions, or handoff notes. Comments create a clear activity trail for everyone involved in the ticket.",
  },
  {
    id: "permissions",
    title: "Roles and permissions",
    keywords: ["role", "permission", "admin", "staff", "requester", "access"],
    answer:
      "Requesters can create tickets and view their own tickets. Staff/Admin can work queue items, assign steps, and complete workflow actions. Admin has full visibility and management controls.",
  },
];

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
  "how",
  "i",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "that",
  "the",
  "this",
  "to",
  "what",
  "where",
  "who",
  "why",
  "with",
  "you",
]);

function tokenize(input: string) {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token && !STOP_WORDS.has(token));
}

export function answerFromKnowledgeBase(question: string) {
  const tokens = tokenize(question);
  const scored = KNOWLEDGE_BASE.map((entry) => {
    const keywordMatches = entry.keywords.filter((keyword) => tokens.includes(keyword)).length;
    const titleTokens = tokenize(entry.title);
    const titleMatches = titleTokens.filter((token) => tokens.includes(token)).length;
    return {
      entry,
      score: keywordMatches * 2 + titleMatches,
    };
  }).sort((a, b) => b.score - a.score);

  const topMatches = scored.filter((item) => item.score > 0).slice(0, 2);
  if (!topMatches.length) {
    return {
      answer:
        "I can help with workflows, notifications, ticket creation, roles, and dashboard usage. Try asking: 'How do I complete a step?' or 'Where are my unread notifications?'",
      sources: ["Riser Fitness Ticketing Knowledge Base"],
    };
  }

  const primary = topMatches[0].entry;
  const related = topMatches[1]?.entry;
  const relatedLine = related ? `\n\nRelated: ${related.answer}` : "";
  return {
    answer: `${primary.answer}${relatedLine}`,
    sources: topMatches.map((item) => item.entry.title),
  };
}
