"use client";

/**
 * GlobalMarketCapChart
 *
 * Area chart of total global crypto market cap over time.
 */
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { GlobalMarketCapPoint } from "@/lib/types";

interface Props {
  data: GlobalMarketCapPoint[];
  height?: number;
}

function fmtTick(val: number): string {
  if (val >= 1e12) return `$${(val / 1e12).toFixed(1)}T`;
  if (val >= 1e9) return `$${(val / 1e9).toFixed(0)}B`;
  return `$${val}`;
}

function fmtDate(date: string): string {
  const d = new Date(date);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function CustomTooltip({ active, payload }: {
  active?: boolean;
  payload?: { payload: GlobalMarketCapPoint }[];
}) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded border border-line-soft bg-surface px-3 py-2 text-xs shadow-lg">
      <div className="font-semibold text-fg">{fmtTick(p.marketCap)}</div>
      <div className="mt-0.5 text-fg-faint">{fmtDate(p.date)}</div>
    </div>
  );
}

export default function GlobalMarketCapChart({ data, height = 160 }: Props) {
  if (!data.length) return null;

  const step = Math.max(1, Math.floor(data.length / 90));
  const thinned = data.filter((_, i) => i % step === 0 || i === data.length - 1);
  const xInterval = Math.max(0, Math.floor(thinned.length / 6) - 1);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={thinned} margin={{ top: 4, right: 8, bottom: 0, left: 8 }}>
        <defs>
          <linearGradient id="gmcGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--chart-line-4)" stopOpacity={0.3} />
            <stop offset="95%" stopColor="var(--chart-line-4)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line-soft)" vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={fmtDate}
          tick={{ fontSize: 10, fill: "var(--color-fg-faint)" }}
          axisLine={false}
          tickLine={false}
          interval={xInterval}
        />
        <YAxis
          tickFormatter={fmtTick}
          tick={{ fontSize: 10, fill: "var(--color-fg-faint)" }}
          axisLine={false}
          tickLine={false}
          width={44}
          tickCount={4}
        />
        <Tooltip content={<CustomTooltip />} />
        <Area
          type="monotone"
          dataKey="marketCap"
          stroke="var(--chart-line-4)"
          strokeWidth={1.5}
          fill="url(#gmcGrad)"
          dot={false}
          activeDot={{ r: 4, fill: "var(--chart-line-4)" }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
