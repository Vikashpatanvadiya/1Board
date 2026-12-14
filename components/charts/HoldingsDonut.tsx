"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

const COLORS = ["var(--chart-line-1)", "var(--chart-line-4)", "var(--chart-line-3)", "var(--chart-line-2)", "var(--chart-line-5)"];

interface HoldingsDonutProps {
  data: { coin: string; value: number }[];
}

export function HoldingsDonut({ data }: HoldingsDonutProps) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={55}
          outerRadius={80}
          dataKey="value"
          nameKey="coin"
          strokeWidth={2}
          stroke="var(--bg-secondary)"
        >
          {data.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-accent)",
            borderRadius: 8,
            fontSize: 12,
          }}
          formatter={(v: number) =>
            "$" + (v / 1e6).toFixed(1) + "M"
          }
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
