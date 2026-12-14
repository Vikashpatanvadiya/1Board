"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SectorWeek } from "@/lib/types";
import { SECTORS, SECTOR_COLORS } from "@/lib/sector-mapping";

interface StackedAreaChartProps {
  data: SectorWeek[];
}

export function StackedAreaChart({ data }: StackedAreaChartProps) {
  return (
    <ResponsiveContainer width="100%" height={320}>
      <AreaChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
        <XAxis dataKey="week" tickLine={false} axisLine={false} />
        <YAxis
          tickLine={false}
          axisLine={false}
          domain={[0, 100]}
          width={44}
          tickFormatter={(v) => v + "%"}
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
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {SECTORS.map((sector) => (
          <Area
            key={sector}
            type="monotone"
            dataKey={sector}
            stackId="1"
            stroke={SECTOR_COLORS[sector]}
            fill={SECTOR_COLORS[sector]}
            fillOpacity={0.6}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}
