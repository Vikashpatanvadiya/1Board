"use client";

/**
 * FearGreedChart
 *
 * Area chart of the global crypto Fear & Greed index over time.
 * Color-coded: red = fear, yellow = neutral, green = greed.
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
import type { FearGreedPoint } from "@/lib/types";

interface Props {
  data: FearGreedPoint[];
  height?: number;
}

function fearColor(value: number): string {
  if (value <= 20) return "#ef4444"; // extreme fear
  if (value <= 40) return "#f97316"; // fear
  if (value <= 60) return "#eab308"; // neutral
  if (value <= 80) return "#84cc16"; // greed
  return "#22c55e"; // extreme greed
}

function tickDate(date: string): string {
  const d = new Date(date);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// Custom dot that is colored based on the value
function CustomDot(props: {
  cx?: number;
  cy?: number;
  payload?: FearGreedPoint;
}) {
  const { cx, cy, payload } = props;
  if (cx === undefined || cy === undefined || !payload) return null;
  return (
    <circle
      cx={cx}
      cy={cy}
      r={2.5}
      fill={fearColor(payload.value)}
      strokeWidth={0}
    />
  );
}

function CustomTooltip({ active, payload }: {
  active?: boolean;
  payload?: { payload: FearGreedPoint }[];
}) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded border border-line-soft bg-surface px-3 py-2 text-xs shadow-lg">
      <div className="font-semibold" style={{ color: fearColor(p.value) }}>
        {p.label} — {p.value}
      </div>
      <div className="mt-0.5 text-fg-faint">{tickDate(p.date)}</div>
    </div>
  );
}

export default function FearGreedChart({ data, height = 160 }: Props) {
  if (!data.length) return null;

  // Thin the data to at most 90 points for performance
  const step = Math.max(1, Math.floor(data.length / 90));
  const thinned = data.filter((_, i) => i % step === 0 || i === data.length - 1);

  // Show X labels every ~15 days
  const xInterval = Math.max(0, Math.floor(thinned.length / 6) - 1);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={thinned} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="fgGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#eab308" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#eab308" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line-soft)" vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={tickDate}
          tick={{ fontSize: 10, fill: "var(--color-fg-faint)" }}
          axisLine={false}
          tickLine={false}
          interval={xInterval}
        />
        <YAxis
          domain={[0, 100]}
          tick={{ fontSize: 10, fill: "var(--color-fg-faint)" }}
          axisLine={false}
          tickLine={false}
          width={28}
          tickCount={5}
        />
        <Tooltip content={<CustomTooltip />} />
        <Area
          type="monotone"
          dataKey="value"
          stroke="#eab308"
          strokeWidth={1.5}
          fill="url(#fgGrad)"
          dot={<CustomDot />}
          activeDot={{ r: 4, fill: "#eab308" }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
