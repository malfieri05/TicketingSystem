import * as React from "react";
import { cn } from "@/lib/utils";

const progressVariants = {
  default: "bg-primary",
  muted: "bg-muted",
};

interface ProgressProps extends React.ComponentPropsWithoutRef<"div"> {
  value?: number;
  max?: number;
  variant?: keyof typeof progressVariants;
}

const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(
  ({ className, value = 0, max = 100, variant = "default", ...props }, ref) => {
    const pct = max <= 0 ? 0 : Math.min(100, Math.round((Number(value) / Number(max)) * 100));
    return (
      <div
        ref={ref}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        data-slot="progress"
        className={cn(
          "relative h-2 w-full overflow-hidden rounded-full bg-secondary",
          className
        )}
        {...props}
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-300 ease-in-out",
            progressVariants[variant]
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    );
  }
);
Progress.displayName = "Progress";

export { Progress };
