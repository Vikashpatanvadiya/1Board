import { ReactNode } from "react";

interface StatTileProps {
  label: string;
  value: string;
  sub?: ReactNode;
  spark?: ReactNode;
}

export function StatTile({ label, value, sub, spark }: StatTileProps) {
  return (
    <div className="rounded-xl border border-line bg-panel p-4">
      <div className="text-[11px] font-medium uppercase tracking-wide text-fg-faint">
        {label}
      </div>
      <div className="mt-1 flex items-end justify-between gap-3">
        <div>
          <div className="tnum text-xl font-bold text-fg">{value}</div>
          {sub && (
            <div className="mt-0.5 text-xs text-fg-soft">{sub}</div>
          )}
        </div>
        {spark && <div className="h-8 w-20">{spark}</div>}
      </div>
    </div>
  );
}
