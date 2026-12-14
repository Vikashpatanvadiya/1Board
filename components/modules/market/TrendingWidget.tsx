"use client";

import { useState } from "react";
import { useTrending } from "@/lib/api";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { LoadingPanel, ErrorPanel } from "@/components/ui/DataState";
import { fmtCompact, fmtAgo, fmtPct } from "@/lib/format";

type Tab = "coins" | "nfts" | "categories";

export function TrendingWidget() {
  const [tab, setTab] = useState<Tab>("coins");
  const { data, error, isLoading } = useTrending();

  const TABS: { key: Tab; label: string; count: number }[] = [
    { key: "coins", label: "Coins", count: data?.coins.length ?? 0 },
    { key: "nfts", label: "NFTs", count: data?.nfts.length ?? 0 },
    { key: "categories", label: "Categories", count: data?.categories.length ?? 0 },
  ];

  return (
    <Card>
      <CardTitle
        right={
          <span className="text-xs text-fg-faint">
            {data ? fmtAgo(data.capturedAt) : ""}
          </span>
        }
      >
        🔥 Trending (24h)
      </CardTitle>

      {/* Tab bar */}
      <div className="mb-4 flex gap-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={
              "rounded-lg px-3 py-1 text-xs font-medium transition-colors " +
              (tab === t.key
                ? "bg-raised text-fg border border-line-strong"
                : "text-fg-soft hover:text-fg hover:bg-raised/50")
            }
          >
            {t.label}
            {data && t.count > 0 && (
              <span className="ml-1 text-fg-faint">({t.count})</span>
            )}
          </button>
        ))}
      </div>

      {error && <ErrorPanel error={error} />}
      {isLoading && !data && <LoadingPanel rows={7} label="Loading trending" />}

      {/* ── Coins ── */}
      {tab === "coins" && data && (
        <div className="space-y-0 divide-y divide-line/40">
          {data.coins.map((coin, i) => (
            <a
              key={coin.id}
              href={`https://www.coingecko.com/en/coins/${coin.id}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 py-2.5 px-1 hover:bg-raised/50 rounded transition-colors group"
            >
              <span className="w-5 text-right text-xs text-fg-faint shrink-0 tabular-nums">
                {i + 1}
              </span>
              {coin.thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={coin.thumb}
                  alt={coin.symbol}
                  className="h-6 w-6 rounded-full shrink-0"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                />
              ) : (
                <div className="h-6 w-6 rounded-full bg-raised shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <span className="text-sm font-medium text-fg group-hover:text-gold transition-colors">
                  {coin.name}
                </span>
                <span className="ml-1.5 text-xs text-fg-faint uppercase">{coin.symbol}</span>
              </div>
              <div className="text-right shrink-0">
                {coin.priceUsd !== null && (
                  <div className="text-sm tabular-nums text-fg">
                    {coin.priceUsd >= 1
                      ? `$${coin.priceUsd.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
                      : coin.priceUsd >= 0.001
                        ? `$${coin.priceUsd.toFixed(5)}`
                        : `$${coin.priceUsd.toExponential(2)}`}
                  </div>
                )}
                {coin.change24hPct !== null && (
                  <div
                    className={
                      "text-xs tabular-nums " +
                      (coin.change24hPct >= 0 ? "text-positive" : "text-negative")
                    }
                  >
                    {fmtPct(coin.change24hPct)}
                  </div>
                )}
              </div>
              {coin.marketCapRank > 0 && (
                <span className="text-[10px] text-fg-faint shrink-0 w-10 text-right">
                  #{coin.marketCapRank}
                </span>
              )}
            </a>
          ))}
        </div>
      )}

      {/* ── NFTs ── */}
      {tab === "nfts" && data && (
        <div className="space-y-0 divide-y divide-line/40">
          {data.nfts.length === 0 && (
            <p className="py-4 text-center text-sm text-fg-faint">No NFT data</p>
          )}
          {data.nfts.map((nft, i) => (
            <a
              key={nft.id}
              href={`https://www.coingecko.com/en/nft/${nft.id}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 py-2.5 px-1 hover:bg-raised/50 rounded transition-colors group"
            >
              <span className="w-5 text-right text-xs text-fg-faint shrink-0">{i + 1}</span>
              {nft.thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={nft.thumb}
                  alt={nft.name}
                  className="h-6 w-6 rounded shrink-0"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                />
              ) : (
                <div className="h-6 w-6 rounded bg-raised shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <span className="text-sm font-medium text-fg group-hover:text-gold transition-colors">
                  {nft.name}
                </span>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm tabular-nums text-fg">
                  {nft.floorPriceNative.toFixed(3)} {nft.nativeCurrency}
                </div>
                <div
                  className={
                    "text-xs tabular-nums " +
                    (nft.floorChange24hPct >= 0 ? "text-positive" : "text-negative")
                  }
                >
                  {fmtPct(nft.floorChange24hPct)}
                </div>
              </div>
            </a>
          ))}
        </div>
      )}

      {/* ── Categories ── */}
      {tab === "categories" && data && (
        <div className="space-y-0 divide-y divide-line/40">
          {data.categories.length === 0 && (
            <p className="py-4 text-center text-sm text-fg-faint">No category data</p>
          )}
          {data.categories.map((cat, i) => (
            <a
              key={cat.id}
              href={`https://www.coingecko.com/en/categories/${cat.slug}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 py-2.5 px-1 hover:bg-raised/50 rounded transition-colors group"
            >
              <span className="w-5 text-right text-xs text-fg-faint shrink-0">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <span className="text-sm font-medium text-fg group-hover:text-gold transition-colors">
                  {cat.name}
                </span>
                <span className="ml-2 text-[10px] text-fg-faint">{cat.coinsCount} coins</span>
              </div>
              <div className="text-right shrink-0">
                {cat.marketCap > 0 && (
                  <div className="text-sm tabular-nums text-fg">{fmtCompact(cat.marketCap)}</div>
                )}
                <div
                  className={
                    "text-xs tabular-nums " +
                    (cat.marketCapChangePct24h >= 0 ? "text-positive" : "text-negative")
                  }
                >
                  {fmtPct(cat.marketCapChangePct24h)}
                </div>
              </div>
            </a>
          ))}
        </div>
      )}

      <p className="mt-3 text-[10px] text-fg-faint">
        Source: CoinGecko /search/trending · updates every 10–15 min
      </p>
    </Card>
  );
}
