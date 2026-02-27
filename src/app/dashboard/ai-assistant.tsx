"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Bot, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ActionProposal = {
  action: "create_ticket" | "add_comment";
  summary: string;
  payload: Record<string, unknown>;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text?: string;
  sources?: string[];
  proposal?: ActionProposal;
  undoToken?: string;
};

type ChatResponse =
  | { answer: string; sources?: string[]; mode: string; navigation?: string; type?: "clarify" }
  | {
      type: "action_proposal";
      action: "create_ticket" | "add_comment";
      summary: string;
      payload: Record<string, unknown>;
    };

const QUICK_PROMPTS = [
  "How do I complete a step?",
  "Where are unread notifications?",
  "How do ticket workflows work?",
];

export function AIAssistant({ userRole }: { userRole: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [undoingId, setUndoingId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: `Hi! I am your Riser Fitness ticketing assistant. I can help with workflows, notifications, and how to use the system. (${userRole} view)`,
    },
  ]);

  async function askAssistant(message: string) {
    const trimmed = message.trim();
    if (!trimmed || loading) return;

    const userMessage: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const ticketId = pathname?.startsWith("/dashboard/tickets/")
        ? pathname.replace("/dashboard/tickets/", "").split("/")[0]
        : undefined;
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          context: { currentPage: pathname ?? undefined, ticketId: ticketId || undefined },
        }),
      });
      if (!response.ok) throw new Error("Failed to get assistant response");

      const data = (await response.json()) as ChatResponse;

      if (data.type === "action_proposal") {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            proposal: {
              action: data.action,
              summary: data.summary,
              payload: data.payload,
            },
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.answer,
          sources: data.sources,
        },
      ]);
      if ("navigation" in data && data.navigation) {
        router.push(data.navigation);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: "I could not respond right now. Please try again in a moment.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function confirmAction(messageId: string, proposal: ActionProposal) {
    setLoading(true);
    try {
      const res = await fetch("/api/chat/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: proposal.action, payload: proposal.payload }),
      });
      const data = (await res.json()) as { success?: boolean; answer?: string; undoToken?: string; error?: string };
      if (!res.ok || !data.success) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId ? { ...m, text: data.error ?? "Action failed.", proposal: undefined } : m
          )
        );
        return;
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, text: data.answer ?? "Done.", proposal: undefined, undoToken: data.undoToken }
            : m
        )
      );
    } finally {
      setLoading(false);
    }
  }

  function cancelProposal(messageId: string) {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, text: "Cancelled.", proposal: undefined } : m))
    );
  }

  async function handleUndo(messageId: string, undoToken: string) {
    setUndoingId(messageId);
    try {
      const res = await fetch("/api/chat/undo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ undoToken }),
      });
      const data = (await res.json()) as { success?: boolean; answer?: string };
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, text: data.answer ?? "Undone.", undoToken: undefined } : m))
      );
    } finally {
      setUndoingId(null);
    }
  }

  return (
    <>
      <div className="fixed bottom-5 right-5 z-40 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "flex size-14 shrink-0 items-center justify-center rounded-full border-2 border-white/20 bg-[#131722] text-white shadow-lg transition hover:bg-white/10 hover:border-white/30 focus:outline-none focus:ring-2 focus:ring-emerald-500/60",
            open && "ring-2 ring-emerald-500/60 border-emerald-500/40"
          )}
          aria-label={open ? "Close assistant" : "Open AI assistant"}
        >
          <Bot className="size-7" strokeWidth={2} />
        </button>
        <span className="text-xs font-medium text-white/90">Ai assistant</span>
      </div>

      {open && (
        <div className="fixed bottom-24 right-5 z-40 w-[380px] overflow-hidden rounded-2xl border border-white/10 bg-[#0f1116]/95 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)] backdrop-blur-sm">
          <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
            <p className="text-sm font-semibold text-white">Riser Fitness Ai Assistant</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex size-8 shrink-0 items-center justify-center rounded-md text-white/60 transition hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-white/20"
              aria-label="Close assistant"
            >
              <X className="size-4" strokeWidth={2.5} />
            </button>
          </div>

          <div className="max-h-[380px] space-y-2 overflow-y-auto px-4 py-3">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "rounded-xl px-3 py-2.5 text-sm leading-5",
                  message.role === "assistant"
                    ? "bg-white/[0.06] text-white"
                    : "bg-emerald-500/15 text-emerald-100"
                )}
              >
                {message.proposal ? (
                  <div className="space-y-2">
                    <p>{message.proposal.summary}</p>
                    <p className="text-xs text-white/60">Confirm to run this action.</p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => confirmAction(message.id, message.proposal!)}
                        disabled={loading}
                      >
                        Confirm
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => cancelProposal(message.id)}
                        disabled={loading}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    {message.text && <p className="whitespace-pre-wrap">{message.text}</p>}
                    {message.sources && message.sources.length > 0 && (
                      <p className="mt-2 text-xs text-white/60">
                        Sources: {message.sources.join(", ")}
                      </p>
                    )}
                    {message.undoToken && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-2"
                        onClick={() => handleUndo(message.id, message.undoToken!)}
                        disabled={!!undoingId}
                      >
                        {undoingId === message.id ? "Undoing…" : "Undo"}
                      </Button>
                    )}
                  </>
                )}
              </div>
            ))}
            {loading && (
              <div className="rounded-xl bg-white/[0.06] px-3 py-2.5 text-sm text-white/80">
                Thinking...
              </div>
            )}
          </div>

          <div className="border-t border-white/5 p-4">
            <div className="mb-3 flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => askAssistant(prompt)}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-white/80 transition hover:bg-white/10 hover:border-white/20"
                >
                  {prompt}
                </button>
              ))}
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void askAssistant(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ask how to do something..."
                className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.06] px-3.5 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/30"
              />
              <Button type="submit" size="sm" disabled={loading || input.trim().length < 2}>
                Send
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
