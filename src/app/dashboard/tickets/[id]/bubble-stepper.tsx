"use client";

import { cn } from "@/lib/utils";
import type { StepStatus } from "@prisma/client";

type StepForStepper = { id: string; stepName: string; stepOrder: number; status: StepStatus };

export function BubbleStepper({ steps }: { steps: StepForStepper[] }) {
  if (steps.length === 0) return null;

  return (
    <div className="w-full">
      {/* Bubble track: connecting line + bubbles */}
      <div className="relative flex items-center justify-between gap-0 px-2">
        {/* Track: gray line */}
        <div
          className="absolute left-0 right-0 top-5 h-0.5 -translate-y-1/2 rounded-full bg-muted"
          style={{ left: "5%", right: "5%" }}
          aria-hidden
        />
        {/* Filled progress segment */}
        <div
          className="absolute top-5 h-0.5 -translate-y-1/2 rounded-full bg-emerald-500 transition-all duration-500"
          style={{
            left: "5%",
            width: `${(steps.filter((s) => s.status === "DONE").length / Math.max(1, steps.length)) * 90}%`,
          }}
          aria-hidden
        />
        {steps.map((step, index) => {
          const isDone = step.status === "DONE";
          const isCurrent = step.status === "IN_PROGRESS";
          const isPending = step.status === "PENDING";
          return (
            <div
              key={step.id}
              className="relative z-10 flex flex-col items-center gap-2"
              style={{ flex: "0 0 auto" }}
            >
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold shadow-sm transition-all duration-300",
                  "bg-background",
                  isDone &&
                    "border-emerald-500 bg-emerald-500 text-white dark:bg-emerald-600 dark:border-emerald-600",
                  isCurrent &&
                    "border-amber-500 bg-amber-50 text-amber-700 dark:border-amber-400 dark:bg-amber-950/50 dark:text-amber-300 animate-[pulse_2s_ease-in-out_infinite] ring-4 ring-amber-200/60 dark:ring-amber-800/40",
                  isPending && "border-muted-foreground/30 text-muted-foreground"
                )}
              >
                {isDone ? (
                  <svg className="size-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  index + 1
                )}
              </span>
              <span
                className={cn(
                  "max-w-[90px] text-center text-xs font-medium leading-tight",
                  isDone && "text-emerald-700 dark:text-emerald-400",
                  isCurrent && "text-amber-700 dark:text-amber-300",
                  isPending && "text-muted-foreground"
                )}
              >
                {step.stepName}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
