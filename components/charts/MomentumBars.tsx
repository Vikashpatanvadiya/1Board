"use client";

import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SectorWow } from "@/lib/types";
import { SECTOR_COLORS } from "@/lib/sector-mapping";

interface MomentumBarsProps {
  data: SectorWow[];
}

export function MomentumBars({ data }: MomentumBarsProps) {
  const sorted = [...data].sort((a, b) => b.change7dPct - a.change7dPct);

  return (
    <ResponsiveContainer width="100%" height={320}>
      <BarChart
        data={sorted}
        layout="vertical"
        margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
      >
        <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v) => v + "%"} />
        <YAxis
          type="category"
          dataKey="sector"
          tickLine={false}
          axisLine={false}
          width={90}
        />
        <Tooltip
          contentStyle={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-accent)",
            borderRadius: 8,
            fontSize: 12,
          }}
          formatter={(v: number) => v.toFixed(1) + "%"}
        />
        <Bar dataKey="change7dPct" radius={[0, 4, 4, 0]}>
          {sorted.map((entry) => (
            <Cell
              key={entry.sector}
              fill={SECTOR_COLORS[entry.sector] || "var(--chart-line-1)"}
              fillOpacity={0.8}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
