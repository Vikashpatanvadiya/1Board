"use client";

import { useTrendingPools } from "@/lib/api";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { LoadingPanel, ErrorPanel } from "@/components/ui/DataState";
import { fmtCompact, fmtAgo, fmtPct } from "@/lib/format";

export function TrendingPools() {
  const { data, error, isLoading } = useTrendingPools();

  return (
    <Card>
      <CardTitle
        right={
          data ? (
            <Badge tone="positive">{data.pools.length} pools</Badge>
          ) : (
            <span className="text-xs text-fg-faint">live</span>
          )
        }
      >
        ⚡ Trending Solana Pools
      </CardTitle>

      {error && <ErrorPanel error={error} />}
      {isLoading && !data && <LoadingPanel rows={6} label="Loading trending pools" />}

      {data && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-line">
                  {["#", "Pool", "DEX", "Liquidity", "24h Volume", "24h %"].map((h) => (
                    <th
                      key={h}
                      className="pb-2 pr-3 text-left text-[10px] uppercase tracking-wide text-fg-faint font-medium whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.pools.map((pool, i) => (
                  <tr
                    key={pool.address}
                    className="border-b border-line/40 hover:bg-raised/50 transition-colors"
                  >
                    <td className="py-2.5 pr-3 text-fg-faint">{i + 1}</td>
                    <td className="py-2.5 pr-3">
                      <a
                        href={`https://www.geckoterminal.com/solana/pools/${pool.address}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-fg hover:text-gold transition-colors"
                      >
                        {pool.name}
                      </a>
                      <div className="text-[10px] text-fg-faint font-mono">
                        {pool.address.slice(0, 8)}…
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-fg-soft capitalize">
                      {pool.dex.replace(/-/g, " ")}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-fg">
                      {fmtCompact(pool.reserveUsd)}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-fg-soft">
                      {fmtCompact(pool.volume24h)}
                    </td>
                    <td className="py-2.5 tabular-nums">
                      {pool.priceChange24h !== null ? (
                        <span className={pool.priceChange24h >= 0 ? "text-positive" : "text-negative"}>
                          {fmtPct(pool.priceChange24h)}
                        </span>
                      ) : (
                        <span className="text-fg-faint">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[10px] text-fg-faint">
            Source: CoinGecko /onchain/networks/solana/trending_pools ·{" "}
            {fmtAgo(data.capturedAt)} · refreshes every 2 min
          </p>
        </>
      )}
    </Card>
  );
}
