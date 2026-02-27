"use client";

import { useState } from "react";
import { completeStep, assignStepToMe } from "./actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getDepartmentForStep } from "@/lib/workflows";
import type { TicketStep, StepStatus } from "@prisma/client";
import type { TicketType } from "@prisma/client";

type StepWithRelations = TicketStep & {
  assignee: { id: string; name: string | null; email: string } | null;
  completedBy: { name: string | null; email: string } | null;
};

const stepStatusLabel: Record<StepStatus, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In progress",
  DONE: "Done",
};

export function TicketWorkflow({
  steps,
  ticketId,
  ticketType,
  currentUserId,
  canComplete,
  canAssign,
}: {
  steps: StepWithRelations[];
  ticketId: string;
  ticketType: TicketType;
  currentUserId: string;
  canComplete: boolean;
  canAssign: boolean;
}) {
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const currentStep = steps.find((s) => s.status === "IN_PROGRESS");

  async function handleComplete(stepId: string) {
    setCompletingId(stepId);
    try {
      await completeStep(stepId);
    } finally {
      setCompletingId(null);
    }
  }

  async function handleAssignToMe(stepId: string) {
    setAssigningId(stepId);
    try {
      await assignStepToMe(stepId);
    } finally {
      setAssigningId(null);
    }
  }

  return (
    <ul className="space-y-3">
      {steps.map((step, index) => {
        const isCurrent = step.status === "IN_PROGRESS";
        const isDone = step.status === "DONE";
        const canCompleteThis =
          canComplete &&
          isCurrent &&
          (step.assigneeId === currentUserId || (canAssign && !step.assigneeId));
        const canAssignToMe = canAssign && isCurrent && !step.assigneeId;
        return (
          <li
            key={step.id}
            className={cn(
              "flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 transition-colors",
              isCurrent && "border-amber-300 bg-amber-50/80 dark:border-amber-700 dark:bg-amber-950/40",
              isDone && "border-emerald-200/60 bg-emerald-50/30 dark:border-emerald-800/50 dark:bg-emerald-950/20",
              !isDone && !isCurrent && "border-muted/80 bg-muted/20"
            )}
          >
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold shadow-sm",
                  isDone &&
                    "border-emerald-500 bg-emerald-500 text-white dark:bg-emerald-600 dark:border-emerald-600",
                  isCurrent &&
                    "border-amber-500 bg-amber-50 text-amber-700 dark:border-amber-400 dark:bg-amber-950/50 dark:text-amber-300",
                  !isDone && !isCurrent && "border-muted-foreground/30 bg-background text-muted-foreground"
                )}
              >
                {isDone ? (
                  <svg className="size-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  index + 1
                )}
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-medium">{step.stepName}</p>
                  <span className="rounded-md border border-muted-foreground/30 bg-muted/40 px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                    {getDepartmentForStep(ticketType, step.stepOrder)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span>{stepStatusLabel[step.status]}</span>
                  {step.assignee && (
                    <>
                      <span>•</span>
                      <span>Assigned to {step.assignee.name ?? step.assignee.email}</span>
                    </>
                  )}
                  {step.completedBy && (
                    <>
                      <span>•</span>
                      <span>Done by {step.completedBy.name ?? step.completedBy.email}</span>
                      {step.completedAt && (
                        <span> on {new Date(step.completedAt).toLocaleDateString()}</span>
                      )}
                    </>
                  )}
                  {step.notes && (
                    <>
                      <span>•</span>
                      <span className="italic">&quot;{step.notes}&quot;</span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {canAssignToMe && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleAssignToMe(step.id)}
                  disabled={!!assigningId}
                >
                  {assigningId === step.id ? "Assigning…" : "Assign to me"}
                </Button>
              )}
              {canCompleteThis && (
                <Button
                  size="sm"
                  onClick={() => handleComplete(step.id)}
                  disabled={!!completingId}
                >
                  {completingId === step.id ? "Completing…" : "Complete step"}
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
