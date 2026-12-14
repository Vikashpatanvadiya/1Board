"use client";

import { useState } from "react";
import { useTopMovers, type MoverDuration } from "@/lib/api";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { LoadingPanel, ErrorPanel } from "@/components/ui/DataState";
import { fmtCompact, fmtAgo, fmtPct } from "@/lib/format";
import { CoinDetailDrawer } from "@/components/modules/movers/CoinDetailDrawer";
import type { MoverToken } from "@/lib/types";

const DURATIONS: { label: string; value: MoverDuration }[] = [
  { label: "1h", value: "1h" },
  { label: "24h", value: "24h" },
  { label: "7d", value: "7d" },
  { label: "14d", value: "14d" },
  { label: "30d", value: "30d" },
];

function TokenRow({
  rank,
  token,
  onClick,
}: {
  rank: number;
  token: MoverToken;
  onClick: () => void;
}) {
  const { name, symbol, image, marketCapRank, priceUsd, volume24hUsd, changePct } = token;
  const isGain = (changePct ?? 0) >= 0;

  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-raised transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
    >
      <span className="w-5 text-right text-xs text-fg-faint shrink-0">{rank}</span>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt={symbol}
          className="h-7 w-7 rounded-full shrink-0"
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = "none";
          }}
        />
      ) : (
        <div className="h-7 w-7 rounded-full bg-raised shrink-0" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium text-fg truncate">{name}</span>
          <span className="text-xs text-fg-faint shrink-0 uppercase">{symbol}</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-fg-soft">
          {priceUsd !== null && (
            <span>
              {priceUsd >= 1
                ? `$${priceUsd.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
                : priceUsd >= 0.001
                  ? `$${priceUsd.toFixed(5)}`
                  : `$${priceUsd.toExponential(2)}`}
            </span>
          )}
          {marketCapRank && (
            <span className="text-fg-faint">#{marketCapRank}</span>
          )}
          {volume24hUsd !== null && (
            <span className="text-fg-faint">{fmtCompact(volume24hUsd)} vol</span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {changePct !== null && (
          <span
            className={
              "text-sm font-semibold tabular-nums " +
              (isGain ? "text-positive" : "text-negative")
            }
          >
            {fmtPct(changePct)}
          </span>
        )}
        {/* Chevron hint */}
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-fg-faint"
        >
          <path d="M9 18l6-6-6-6" />
        </svg>
      </div>
    </button>
  );
}

export default function MoversPage() {
  const [duration, setDuration] = useState<MoverDuration>("24h");
  const [selected, setSelected] = useState<MoverToken | null>(null);
  const { data, error, isLoading } = useTopMovers(duration);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Top Movers</h1>
        <p className="mt-1 max-w-2xl text-sm text-fg-soft">
          The 20 biggest gainers and losers across the entire CoinGecko universe.
          Click any token for a full detail view — price chart, market cap, supply,
          ATH, links and more.
        </p>
      </div>

      {/* Duration picker */}
      <div className="flex flex-wrap gap-2">
        {DURATIONS.map((d) => (
          <button
            key={d.value}
            onClick={() => setDuration(d.value)}
            className={
              "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors " +
              (duration === d.value
                ? "border-line-strong bg-raised text-fg"
                : "border-line bg-transparent text-fg-soft hover:border-line-strong hover:text-fg")
            }
          >
            {d.label}
          </button>
        ))}
        {data && (
          <span className="ml-auto text-xs text-fg-faint self-center">
            {fmtAgo(data.capturedAt)}
          </span>
        )}
      </div>

      {error && <ErrorPanel error={error} />}
      {isLoading && !data && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <LoadingPanel rows={10} label="Loading gainers" />
          <LoadingPanel rows={10} label="Loading losers" />
        </div>
      )}

      {data && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Gainers */}
          <Card>
            <CardTitle
              right={
                <Badge tone="positive">↑ {data.gainers.length} gainers</Badge>
              }
            >
              Top Gainers
            </CardTitle>
            <div className="divide-y divide-line/40">
              {data.gainers.length === 0 ? (
                <p className="py-4 text-center text-sm text-fg-faint">No data</p>
              ) : (
                data.gainers.map((t, i) => (
                  <TokenRow
                    key={t.id}
                    rank={i + 1}
                    token={t}
                    onClick={() => setSelected(t)}
                  />
                ))
              )}
            </div>
          </Card>

          {/* Losers */}
          <Card>
            <CardTitle
              right={
                <Badge tone="negative">↓ {data.losers.length} losers</Badge>
              }
            >
              Top Losers
            </CardTitle>
            <div className="divide-y divide-line/40">
              {data.losers.length === 0 ? (
                <p className="py-4 text-center text-sm text-fg-faint">No data</p>
              ) : (
                data.losers.map((t, i) => (
                  <TokenRow
                    key={t.id}
                    rank={i + 1}
                    token={t}
                    onClick={() => setSelected(t)}
                  />
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      <p className="text-xs text-fg-faint">
        Source:{" "}
        <a
          href="https://docs.coingecko.com/reference/coins-top-gainers-losers"
          className="hover:underline"
          target="_blank"
          rel="noreferrer"
        >
          CoinGecko /coins/top_gainers_losers
        </a>{" "}
        (Analyst+ plan) · Click any row to open the full coin detail view.
      </p>

      {/* Detail drawer — mounts only when a token is selected */}
      {selected && (
        <CoinDetailDrawer
          token={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
