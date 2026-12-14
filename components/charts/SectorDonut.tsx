"use client";

import { Cell, PieChart, Pie, Tooltip, ResponsiveContainer } from "recharts";
import type { SectorWow } from "@/lib/types";
import { SECTOR_COLORS } from "@/lib/sector-mapping";
import { fmtCompact } from "@/lib/format";

interface SectorDonutProps {
  data: SectorWow[];
}

interface TooltipPayload {
  name: string;
  value: number;
  payload: SectorWow & { displayShare: number };
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayload[];
}) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-panel px-3 py-2.5 text-xs shadow-lg">
      <div className="mb-1 flex items-center gap-2 font-semibold text-fg">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ background: SECTOR_COLORS[d.sector] }}
        />
        {d.sector}
      </div>
      <div className="space-y-0.5 text-fg-soft">
        <div>Market cap: {fmtCompact(d.marketCap)}</div>
        <div>Share: {d.dominancePct.toFixed(1)}%</div>
        {d.shareChange7dPp !== null && (
          <div
            className={
              d.shareChange7dPp >= 0 ? "text-positive" : "text-negative"
            }
          >
            7d Δ share: {d.shareChange7dPp >= 0 ? "+" : ""}
            {d.shareChange7dPp.toFixed(2)}pp
          </div>
        )}
      </div>
    </div>
  );
}

export function SectorDonut({ data }: SectorDonutProps) {
  const chartData = data
    .filter((d) => d.marketCap > 0)
    .map((d) => ({ ...d, displayShare: d.dominancePct }));

  return (
    <div className="grid items-center gap-5 sm:grid-cols-[minmax(150px,.85fr)_minmax(0,1fr)]">
      <div className="relative min-w-0">
        <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie
              data={chartData}
              dataKey="displayShare"
              nameKey="sector"
              cx="50%"
              cy="50%"
              innerRadius="66%"
              outerRadius="88%"
              paddingAngle={2}
              strokeWidth={0}
            >
              {chartData.map((entry) => (
                <Cell
                  key={entry.sector}
                  fill={SECTOR_COLORS[entry.sector] ?? "var(--text-muted)"}
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-3xl text-fg">{chartData.length}</span>
          <span className="mt-1 text-xs text-fg-faint">sectors tracked</span>
        </div>
      </div>
      <ul
        className="flex min-w-0 flex-col gap-3"
        aria-label="Sector allocations"
      >
        {[...chartData]
          .sort((a, b) => b.dominancePct - a.dominancePct)
          .map((entry) => (
            <li key={entry.sector} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-2 text-fg-soft">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ background: SECTOR_COLORS[entry.sector] }}
                  />
                  {entry.sector}
                </span>
                <span className="font-mono text-fg">
                  {entry.dominancePct.toFixed(1)}%
                </span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-raised">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${entry.dominancePct}%`,
                    background: SECTOR_COLORS[entry.sector],
                  }}
                />
              </div>
            </li>
          ))}
      </ul>
    </div>
  );
}
