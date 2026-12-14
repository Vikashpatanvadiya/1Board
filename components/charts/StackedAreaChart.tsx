"use client";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SectorWeek } from "@/lib/types";
import { SECTORS, SECTOR_COLORS } from "@/lib/sector-mapping";
const tooltip = {
  background: "var(--bg-elevated)",
  color: "var(--text-primary)",
  border: "1px solid var(--border-accent)",
  borderRadius: 8,
  fontSize: 12,
};
export function StackedAreaChart({ data }: { data: SectorWeek[] }) {
  if (!data.length)
    return (
      <p className="py-12 text-sm text-fg-soft">
        No sector observations have been captured yet.
      </p>
    );
  const single = data.length === 1;
  return (
    <div className="flex min-w-0 flex-col gap-5">
      {single ? (
        <>
          <p className="text-sm leading-6 text-fg-soft">
            First captured allocation. A historical trend will appear after
            another distinct observation.
          </p>
          <ResponsiveContainer width="100%" height={340}>
            <BarChart
              data={SECTORS.map((sector) => ({
                sector,
                share: Number(data[0][sector] ?? 0),
              }))}
              layout="vertical"
              margin={{ left: 12, right: 30 }}
            >
              <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
              <XAxis
                type="number"
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
              />
              <YAxis
                type="category"
                dataKey="sector"
                width={90}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={tooltip}
                formatter={(v: number) => `${v.toFixed(2)}%`}
              />
              <Bar
                dataKey="share"
                name="Share"
                fill="var(--chart-line-1)"
                radius={[0, 3, 3, 0]}
                maxBarSize={20}
              />
            </BarChart>
          </ResponsiveContainer>
        </>
      ) : (
        <ResponsiveContainer width="100%" height={400}>
          <AreaChart
            data={data}
            margin={{ top: 20, right: 20, left: 0, bottom: 20 }}
          >
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis
              dataKey="week"
              tickLine={false}
              axisLine={false}
              minTickGap={40}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              domain={[0, 100]}
              width={48}
              tickFormatter={(v) => `${v}%`}
            />
            <Tooltip
              contentStyle={tooltip}
              formatter={(v: number) => `${v.toFixed(2)}%`}
            />
            {SECTORS.map((sector) => (
              <Area
                key={sector}
                type="linear"
                dataKey={sector}
                stackId="1"
                stroke={SECTOR_COLORS[sector]}
                fill={SECTOR_COLORS[sector]}
                fillOpacity={0.65}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      )}
      <div
        className="flex flex-wrap gap-x-5 gap-y-3"
        aria-label="Sector colors"
      >
        {SECTORS.map((sector) => (
          <span
            key={sector}
            className="flex items-center gap-2 text-xs text-fg-soft"
          >
            <span
              className="size-2 rounded-full"
              style={{ background: SECTOR_COLORS[sector] }}
            />
            {sector}
          </span>
        ))}
      </div>
    </div>
  );
}
