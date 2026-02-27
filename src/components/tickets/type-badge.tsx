import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const typeStyles: Record<string, string> = {
  MAINTENANCE: "border-slate-200 bg-slate-50 text-slate-700 dark:bg-slate-800/50 dark:text-slate-300",
  HR_NEW_HIRE: "border-violet-200 bg-violet-50 text-violet-800 dark:bg-violet-950/50 dark:text-violet-300",
  HR_TERMINATION: "border-rose-200 bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300",
  HR_PAY_CHANGE: "border-indigo-200 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300",
  MARKETING: "border-fuchsia-200 bg-fuchsia-50 text-fuchsia-800 dark:bg-fuchsia-950/50 dark:text-fuchsia-300",
};

export function TypeBadge({ type }: { type: string }) {
  const label = type.replace(/_/g, " ");
  return (
    <Badge
      variant="outline"
      className={cn("font-medium", typeStyles[type] ?? "border-border")}
    >
      {label}
    </Badge>
  );
}
