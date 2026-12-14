"use client";

import dynamic from "next/dynamic";
import { useMarketIntel, useGlobalDefi } from "@/lib/api";
import { Card, CardTitle } from "@/components/ui/Card";
import { StatTile } from "@/components/ui/StatTile";
import { Badge } from "@/components/ui/Badge";
import { LoadingPanel, ErrorPanel } from "@/components/ui/DataState";
import { fmtAgo, fmtCompact, fmtPct } from "@/lib/format";

const FearGreedChart = dynamic(() => import("@/components/charts/FearGreedChart"), { ssr: false });
const GlobalMarketCapChart = dynamic(() => import("@/components/charts/GlobalMarketCapChart"), { ssr: false });

function fearColor(value: number): string {
  if (value <= 20) return "text-negative";
  if (value <= 40) return "text-[#f97316]";
  if (value <= 60) return "text-[#eab308]";
  if (value <= 80) return "text-[#84cc16]";
  return "text-positive";
}

function fearBadgeTone(value: number): "negative" | "gold" | "positive" | "neutral" {
  if (value <= 40) return "negative";
  if (value <= 60) return "gold";
  return "positive";
}

export default function MarketPage() {
  const { data, error, isLoading } = useMarketIntel();
  const defi = useGlobalDefi();

  const fg = data?.currentFearGreed ?? null;
  const latestCap = data?.globalChart[data.globalChart.length - 1]?.marketCap ?? null;
  const prevCap = data && data.globalChart.length > 1
    ? data.globalChart[data.globalChart.length - 2].marketCap : null;
  const capChangePct = latestCap && prevCap && prevCap > 0
    ? ((latestCap - prevCap) / prevCap) * 100 : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Market Intelligence</h1>
        <p className="mt-1 max-w-2xl text-sm text-fg-soft">
          Global crypto market cap, Fear &amp; Greed index, and DeFi market data —
          all from CoinGecko Pro endpoints.
        </p>
      </div>

      {error && <ErrorPanel error={error} />}
      {isLoading && !data && <LoadingPanel rows={6} label="Loading market data" />}

      {data && (
        <>
          {/* ── Crypto market stat tiles ── */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              label="Fear & Greed"
              value={fg ? `${fg.value}` : "—"}
              sub={fg ? <span className={fearColor(fg.value)}>{fg.label}</span> : undefined}
            />
            <StatTile
              label="Global Market Cap"
              value={latestCap ? fmtCompact(latestCap) : "—"}
              sub={
                capChangePct !== null ? (
                  <span className={capChangePct >= 0 ? "text-positive" : "text-negative"}>
                    {capChangePct >= 0 ? "+" : ""}{capChangePct.toFixed(1)}% 1d
                  </span>
                ) : undefined
              }
            />
            <StatTile
              label="90d F&G Low"
              value={data.fearGreed.length ? String(Math.min(...data.fearGreed.map((p) => p.value))) : "—"}
              sub={<span className="text-fg-faint">Extreme Fear = 0</span>}
            />
            <StatTile
              label="90d F&G High"
              value={data.fearGreed.length ? String(Math.max(...data.fearGreed.map((p) => p.value))) : "—"}
              sub={<span className="text-fg-faint">Extreme Greed = 100</span>}
            />
          </div>

          {/* ── DeFi stat tiles ── */}
          {defi.data && (
            <div>
              <h2 className="mb-3 text-sm font-semibold text-fg">DeFi Market</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatTile
                  label="DeFi Market Cap"
                  value={fmtCompact(defi.data.defiMarketCap)}
                  sub={<span className="text-fg-faint">Top 100 DeFi protocols</span>}
                />
                <StatTile
                  label="DeFi 24h Volume"
                  value={fmtCompact(defi.data.defiVolume24h)}
                  sub={<span className="text-fg-faint">Trading volume</span>}
                />
                <StatTile
                  label="DeFi Dominance"
                  value={`${defi.data.defiDominancePct.toFixed(2)}%`}
                  sub={<span className="text-fg-faint">of total crypto market cap</span>}
                />
                <StatTile
                  label={`Top DeFi: ${defi.data.topCoinName}`}
                  value={`${defi.data.topCoinDominancePct.toFixed(1)}%`}
                  sub={<span className="text-fg-faint">of DeFi market cap</span>}
                />
              </div>
            </div>
          )}

          {/* ── F&G chart ── */}
          <Card>
            <CardTitle
              right={
                fg ? (
                  <Badge tone={fearBadgeTone(fg.value)}>
                    {fg.label} · {fg.value}
                  </Badge>
                ) : (
                  <span className="text-xs text-fg-faint">{fmtAgo(data.capturedAt)}</span>
                )
              }
            >
              Fear &amp; Greed Index — 90 days
            </CardTitle>
            <div className="mb-2 flex flex-wrap gap-4 text-xs text-fg-faint">
              {[
                { label: "0–20 Extreme Fear", color: "bg-red-500" },
                { label: "21–40 Fear", color: "bg-orange-500" },
                { label: "41–60 Neutral", color: "bg-yellow-500" },
                { label: "61–80 Greed", color: "bg-lime-500" },
                { label: "81–100 Extreme Greed", color: "bg-green-500" },
              ].map(({ label, color }) => (
                <span key={label}>
                  <span className={`inline-block h-2 w-2 rounded-full ${color} mr-1`} />
                  {label}
                </span>
              ))}
            </div>
            <FearGreedChart data={data.fearGreed} height={200} />
          </Card>

          {/* ── Global market cap chart ── */}
          <Card>
            <CardTitle right={<span className="text-xs text-fg-faint">{fmtAgo(data.capturedAt)}</span>}>
              Global Crypto Market Cap — 90 days
            </CardTitle>
            <GlobalMarketCapChart data={data.globalChart} height={200} />
          </Card>

          {/* ── Sources ── */}
          <div className="text-xs text-fg-faint space-y-1">
            <p>
              Fear &amp; Greed:{" "}
              <a href="https://docs.coingecko.com/reference/global-fear-and-greed-chart" className="hover:underline" target="_blank" rel="noreferrer">
                CoinGecko /global/fear_and_greed_chart
              </a>
              {" "}(Analyst+). Index: 0 = Extreme Fear, 100 = Extreme Greed.
            </p>
            <p>
              Market cap:{" "}
              <a href="https://docs.coingecko.com/reference/global-market-cap-chart" className="hover:underline" target="_blank" rel="noreferrer">
                CoinGecko /global/market_cap_chart
              </a>
              {" "}(Analyst+).
            </p>
            <p>
              DeFi:{" "}
              <a href="https://docs.coingecko.com/reference/global-defi" className="hover:underline" target="_blank" rel="noreferrer">
                CoinGecko /global/decentralized_finance_defi
              </a>
              . Top 100 DeFi protocols.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
