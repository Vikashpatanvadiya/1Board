import type { Verdict } from "@/lib/types/terminal";

/**
 * Verdict chip.
 *
 * Rendering contract:
 *   survivor    — green    — positive signal confirmed
 *   watch       — blue     — no red flags, monitoring warranted
 *   risky       — orange   — survival scored below threshold (data present)
 *   avoid       — red      — confirmed hard red flag
 *   unknown     — gray     — insufficient data; NOT a negative signal
 *
 * "unknown" must never visually resemble "risky" or "avoid".
 * It is a data-gap state, not a risk state.
 */
const CONFIG: Record<Verdict, { label: string; classes: string; icon: string }> = {
  survivor: {
    label: "Retention screen passed",
    classes: "bg-[var(--positive-muted)] text-positive border-positive/30",
    icon: "✓",
  },
  watch: {
    label: "Watch",
    classes: "bg-[var(--info-muted)] text-info border-info/30",
    icon: "◎",
  },
  risky: {
    label: "Risky",
    classes: "bg-orange-500/10 text-orange-400 border-orange-400/30",
    icon: "⚠",
  },
  avoid: {
    label: "Avoid",
    classes: "bg-[var(--negative-muted)] text-negative border-negative/30",
    icon: "✗",
  },
  unknown: {
    // Gray — explicitly neutral, not a warning color
    label: "Insufficient data",
    classes: "bg-raised text-fg-faint border-line",
    icon: "–",
  },
};

interface Props {
  verdict: Verdict;
  size?: "sm" | "md" | "lg";
}

export function VerdictChip({ verdict, size = "md" }: Props) {
  const { label, classes, icon } = CONFIG[verdict];
  const sizeClasses =
    size === "sm"
      ? "px-1.5 py-0.5 text-[10px]"
      : size === "lg"
        ? "px-4 py-1.5 text-sm font-bold"
        : "px-2.5 py-1 text-xs font-semibold";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border ${sizeClasses} ${classes}`}
      title={`Verdict: ${label}`}
      aria-label={`Verdict: ${label}`}
    >
      <span aria-hidden>{icon}</span>
      {label}
    </span>
  );
}
