"use client";

import {
  Bar,
  BarChart,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SectorWow } from "@/lib/types";
import { SECTOR_COLORS } from "@/lib/sector-mapping";

interface ShareWaterfallProps {
  data: SectorWow[];
}

interface TooltipPayload {
  payload: SectorWow;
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
  if (d.shareChange7dPp === null) return null;

  const gain = d.shareChange7dPp >= 0;
  return (
    <div className="rounded-lg border border-line bg-panel px-3 py-2.5 text-xs shadow-lg">
      <div className="mb-1 flex items-center gap-2 font-semibold text-fg">
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ background: SECTOR_COLORS[d.sector] }}
        />
        {d.sector}
      </div>
      <div className={gain ? "text-positive" : "text-negative"}>
        Share Δ: {gain ? "+" : ""}
        {d.shareChange7dPp.toFixed(2)}pp
      </div>
      <div className="text-fg-soft">Now: {d.dominancePct.toFixed(1)}%</div>
    </div>
  );
}

export function ShareWaterfall({ data }: ShareWaterfallProps) {
  // Show only sectors with known share change, sorted by delta descending.
  const withData = data
    .filter((d) => d.shareChange7dPp !== null)
    .sort((a, b) => (b.shareChange7dPp ?? 0) - (a.shareChange7dPp ?? 0));

  if (withData.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-xs text-fg-faint">
        Share change data needs 7d of collector history.
      </div>
    );
  }

  return (
    <ResponsiveContainer
      width="100%"
      height={Math.max(180, withData.length * 40)}
    >
      <BarChart
        data={withData}
        layout="vertical"
        margin={{ top: 4, right: 32, left: 0, bottom: 4 }}
        barCategoryGap="28%"
      >
        <XAxis
          type="number"
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => `${v > 0 ? "+" : ""}${v.toFixed(1)}pp`}
          tick={{ fontSize: 12, fill: "var(--text-muted)" }}
        />
        <YAxis
          type="category"
          dataKey="sector"
          tickLine={false}
          axisLine={false}
          width={96}
          tick={{ fontSize: 12, fill: "var(--text-secondary)" }}
        />
        <Tooltip
          content={<CustomTooltip />}
          cursor={{ fill: "var(--bg-elevated)", opacity: 0.4 }}
        />
        <ReferenceLine x={0} stroke="var(--border)" strokeWidth={1} />
        <Bar dataKey="shareChange7dPp" radius={[0, 4, 4, 0]}>
          {withData.map((entry) => (
            <Cell
              key={entry.sector}
              fill={
                (entry.shareChange7dPp ?? 0) >= 0
                  ? "var(--positive)"
                  : "var(--negative)"
              }
              fillOpacity={0.75}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
