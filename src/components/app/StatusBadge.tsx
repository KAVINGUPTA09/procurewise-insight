import { cn } from "@/lib/utils";
import type { DecisionTone } from "@/lib/analysis";
import { AlertTriangle } from "lucide-react";

const toneStyles: Record<DecisionTone, string> = {
  approved: "bg-success/10 text-success border-success/25",
  review: "bg-amber-400/15 text-amber-300 border-amber-300/50",
  rejected: "bg-destructive/10 text-destructive border-destructive/25",
  neutral: "bg-muted text-muted-foreground border-border",
};

export function StatusBadge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: DecisionTone | undefined;
  children: React.ReactNode;
  className?: string | undefined;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
        toneStyles[tone],
        className,
      )}
    >
      {tone === "review" ? (
        <AlertTriangle className="size-3.5" aria-hidden="true" />
      ) : (
        <span className="size-1.5 rounded-full bg-current" />
      )}
      {children}
    </span>
  );
}
