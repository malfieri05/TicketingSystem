import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const priorityStyles: Record<string, string> = {
  LOW: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
  MEDIUM: "border-amber-200 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
  HIGH: "border-red-200 bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800",
};

export function PriorityBadge({ priority }: { priority: string }) {
  return (
    <Badge
      variant="outline"
      className={cn("font-medium", priorityStyles[priority] ?? "border-border")}
    >
      {priority}
    </Badge>
  );
}
