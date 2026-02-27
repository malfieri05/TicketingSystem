import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const statusStyles: Record<string, string> = {
  NEW: "border-sky-200 bg-sky-50 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800",
  IN_PROGRESS: "border-amber-200 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
  PENDING: "border-slate-200 bg-slate-50 text-slate-700 dark:bg-slate-800/50 dark:text-slate-300 dark:border-slate-700",
  RESOLVED: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
};

export function StatusBadge({ status }: { status: string }) {
  const label = status.replace(/_/g, " ");
  return (
    <Badge
      variant="outline"
      className={cn("font-medium", statusStyles[status] ?? "border-border")}
    >
      {label}
    </Badge>
  );
}
