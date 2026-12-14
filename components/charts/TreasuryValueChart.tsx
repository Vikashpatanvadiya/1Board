"use client";

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface TreasuryValuePoint {
  t: string;
  /** Market value of the units held, at that date's price. */
  value: number;
  /** Flat line: what the position cost. */
  costBasis: number | null;
}

/**
 * Holdings value against cost basis over time.
 *
 * CoinGecko's public-treasury endpoint reports aggregate holdings and entry
 * value but no per-purchase history, so this does not pretend to be a purchase
 * timeline. It applies the *current* unit count to historical prices, which
 * answers "what would today's position have been worth" rather than "what did
 * they actually hold then". The crossing point with the cost-basis line is the
 * break-even.
 */
export function TreasuryValueChart({
  data,
  height = 280,
}: {
  data: TreasuryValuePoint[];
  height?: number;
}) {
  const fmt = (v: number) =>
    v >= 1e9 ? `$${(v / 1e9).toFixed(1)}B` : `$${(v / 1e6).toFixed(0)}M`;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
        <XAxis dataKey="t" tickLine={false} axisLine={false} minTickGap={40} />
        <YAxis tickLine={false} axisLine={false} tickFormatter={fmt} width={56} />
        <Tooltip
          contentStyle={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-accent)",
            borderRadius: 8,
            fontSize: 12,
          }}
          formatter={(v: number, name) => [fmt(v), name]}
        />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Area
          type="monotone"
          dataKey="value"
          name="Holdings value"
          stroke="var(--accent-gold)"
          fill="var(--chart-area-fill)"
          strokeWidth={2}
          dot={false}
        />
        <Line
          type="monotone"
          dataKey="costBasis"
          name="Cost basis"
          stroke="var(--negative)"
          strokeWidth={2}
          strokeDasharray="5 4"
          dot={false}
          connectNulls
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
