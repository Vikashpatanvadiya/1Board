interface GaugeProps {
  /** Arc fill, 0-100. */
  value: number;
  /**
   * Text for the centre. Defaults to the rounded value, but callers should
   * pass the figure a reader actually cares about — a clamped score of 0 says
   * much less than "-72.8%".
   */
  label?: string;
}

export function Gauge({ value, label }: GaugeProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const color =
    clamped > 50
      ? "var(--positive)"
      : clamped > 20
        ? "var(--accent-gold)"
        : "var(--negative)";

  const circumference = 2 * Math.PI * 36;
  const offset = circumference - (clamped / 100) * circumference * 0.75;

  return (
    <div className="relative h-20 w-20">
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-[135deg]">
        <circle
          cx="40"
          cy="40"
          r="36"
          fill="none"
          stroke="var(--border)"
          strokeWidth="6"
          strokeDasharray={`${circumference * 0.75} ${circumference}`}
          strokeLinecap="round"
        />
        <circle
          cx="40"
          cy="40"
          r="36"
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeDasharray={`${circumference * 0.75} ${circumference}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="tnum text-base font-bold text-fg">
          {label ?? Math.round(clamped)}
        </span>
      </div>
    </div>
  );
}
