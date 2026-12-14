import { ReactNode } from "react";

type BadgeTone =
  | "positive"
  | "negative"
  | "gold"
  | "info"
  | "neutral";

const toneStyles: Record<BadgeTone, string> = {
  positive: "bg-[var(--positive-muted)] text-positive",
  negative: "bg-[var(--negative-muted)] text-negative",
  gold: "bg-[var(--accent-gold-muted)] text-gold",
  info: "bg-[var(--info-muted)] text-info",
  neutral: "bg-raised text-fg-soft",
};

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
}

export function Badge({ children, tone = "neutral" }: BadgeProps) {
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium " +
        toneStyles[tone]
      }
    >
      {children}
    </span>
  );
}
