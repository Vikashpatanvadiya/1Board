"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SurvivalRow } from "@/lib/types";

const COLORS = [
  "var(--chart-line-1)",
  "var(--chart-line-2)",
  "var(--chart-line-3)",
  "var(--chart-line-4)",
  "var(--chart-line-5)",
  "var(--chart-line-6)",
];

interface SurvivalCurveProps {
  data: SurvivalRow[];
}

export function SurvivalCurve({ data }: SurvivalCurveProps) {
  if (data.length === 0) return null;

  // One key per launchpad, day 0..30. A day the sample has not reached yet is
  // left undefined so recharts breaks the line rather than drawing a zero.
  const combined = data[0].curve.map((point, i) => {
    const entry: Record<string, number | undefined> = { day: point.day };
    for (const row of data) {
      const cell = row.curve[i];
      entry[row.launchpadLabel] = cell?.pct ?? undefined;
    }
    return entry;
  });

  // Only chart launchpads that actually have at least one matured point.
  const plotted = data.filter((row) => row.curve.some((c) => c.pct !== null));
  if (plotted.length === 0) return null;

  return (
    <ResponsiveContainer width="100%" height={320}>
      <LineChart data={combined} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          label={{ value: "Days since launch", position: "bottom", offset: -4, fill: "var(--text-muted)", fontSize: 11 }}
        />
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
          itemStyle={{ fontFamily: "var(--font-jetbrains)" }}
          formatter={(v: number) => v.toFixed(1) + "%"}
        />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {plotted.map((row, i) => (
          <Line
            key={row.launchpad}
            type="monotone"
            dataKey={row.launchpadLabel}
            connectNulls={false}
            stroke={COLORS[i % COLORS.length]}
            strokeWidth={2}
            dot={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
