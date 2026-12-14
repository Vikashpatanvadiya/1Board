"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import type { ConcentrationScore } from "@/lib/types/terminal";
import type { HolderData } from "@/lib/solana/holders";

const RISK_COLOR: Record<string, string> = {
  low: "var(--positive)",
  medium: "#eab308",
  high: "var(--negative)",
  unknown: "var(--fg-faint)",
};

interface Props {
  concentration: ConcentrationScore;
  holderData: HolderData;
}

export function HolderChart({ concentration, holderData }: Props) {
  const chartData = holderData.topHolders.slice(0, 10).map((h, i) => ({
    name: `${i + 1}`,
    pct: parseFloat(h.percentage.toFixed(2)),
    isKnown: h.isKnown,
    label: h.label ?? h.address.slice(0, 8) + "…",
    fullAddress: h.address,
  }));

  const riskColor = RISK_COLOR[concentration.risk];

  return (
    <div className="space-y-4">
      {/* Risk chip row */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="rounded-xl border border-line bg-base px-4 py-3">
          <div className="text-[10px] uppercase tracking-wide text-fg-faint">Top 10 Wallets</div>
          <div className="mt-0.5 text-lg font-bold tabular-nums" style={{ color: riskColor }}>
            {concentration.top10Pct !== null ? `${(concentration.top10Pct * 100).toFixed(1)}%` : "—"}
          </div>
          <div className="text-[10px]" style={{ color: riskColor }}>
            {concentration.risk} risk
          </div>
        </div>
        {concentration.top50Pct !== null && (
          <div className="rounded-xl border border-line bg-base px-4 py-3">
            <div className="text-[10px] uppercase tracking-wide text-fg-faint">Top 50 Wallets</div>
            <div className="mt-0.5 text-lg font-bold tabular-nums text-fg">
              {(concentration.top50Pct * 100).toFixed(1)}%
            </div>
          </div>
        )}
        {concentration.lpWalletPct !== null && (
          <div className="rounded-xl border border-line bg-base px-4 py-3">
            <div className="text-[10px] uppercase tracking-wide text-fg-faint">LP / Protocol Wallets</div>
            <div className="mt-0.5 text-lg font-bold tabular-nums text-fg">
              {(concentration.lpWalletPct * 100).toFixed(1)}%
            </div>
          </div>
        )}
        {concentration.holderCount !== null && (
          <div className="rounded-xl border border-line bg-base px-4 py-3">
            <div className="text-[10px] uppercase tracking-wide text-fg-faint">Holder Count</div>
            <div className="mt-0.5 text-lg font-bold tabular-nums text-fg">
              {concentration.holderCount.toLocaleString()}
            </div>
          </div>
        )}
      </div>

      {/* Bar chart */}
      {chartData.length > 0 && (
        <div>
          <div className="mb-2 text-xs font-semibold text-fg-faint uppercase tracking-wide">
            Top 10 Holder Distribution
          </div>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={chartData} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: "var(--fg-faint)" }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10, fill: "var(--fg-faint)" }} axisLine={false} tickLine={false} width={36} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload;
                  return (
                    <div className="rounded border border-line bg-surface px-3 py-2 text-xs shadow">
                      <div className="font-mono text-fg-faint">{d.fullAddress}</div>
                      {d.label !== d.fullAddress.slice(0, 8) + "…" && (
                        <div className="font-semibold text-gold">{d.label}</div>
                      )}
                      <div className="text-fg">{d.pct}%</div>
                      {d.isKnown && <div className="text-fg-faint">LP/Protocol wallet (excluded from risk calc)</div>}
                    </div>
                  );
                }}
              />
              <Bar dataKey="pct" radius={[3, 3, 0, 0]}>
                {chartData.map((d, i) => (
                  <Cell key={i} fill={d.isKnown ? "var(--fg-faint)" : riskColor} opacity={d.isKnown ? 0.4 : 0.9} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <p className="mt-2 text-[10px] text-fg-faint">
            Gray bars are known LP/protocol wallets excluded from the concentration risk calculation.
            Source: {holderData.source === "coingecko" ? "CoinGecko /top_holders" : "Unavailable"}.
          </p>
        </div>
      )}

      {holderData.source === "unavailable" && (
        <p className="text-sm text-fg-faint">
          Holder data unavailable for this token.
        </p>
      )}
    </div>
  );
}



