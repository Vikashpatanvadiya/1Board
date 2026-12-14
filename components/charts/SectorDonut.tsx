"use client";

import {
  Cell,
  PieChart,
  Pie,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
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
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={chartData}
          dataKey="displayShare"
          nameKey="sector"
          cx="50%"
          cy="50%"
          innerRadius="52%"
          outerRadius="78%"
          paddingAngle={2}
          strokeWidth={0}
        >
          {chartData.map((entry) => (
            <Cell
              key={entry.sector}
              fill={SECTOR_COLORS[entry.sector] ?? "#6B7280"}
              opacity={0.85}
            />
          ))}
        </Pie>
        <Tooltip content={<CustomTooltip />} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 11 }}
          formatter={(value) => (
            <span style={{ color: "var(--fg-soft)" }}>{value}</span>
          )}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
