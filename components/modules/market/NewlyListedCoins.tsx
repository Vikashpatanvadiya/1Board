"use client";

import { useNewlyListed } from "@/lib/api";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { LoadingPanel, ErrorPanel } from "@/components/ui/DataState";
import { fmtAgo } from "@/lib/format";

export function NewlyListedCoins({ limit = 20 }: { limit?: number }) {
  const { data, error, isLoading } = useNewlyListed();

  return (
    <Card>
      <CardTitle
        right={
          data ? (
            <Badge tone="info">{data.coins.length} coins</Badge>
          ) : (
            <span className="text-xs text-fg-faint">loading…</span>
          )
        }
      >
        🆕 Recently Listed
      </CardTitle>

      {error && <ErrorPanel error={error} />}
      {isLoading && !data && <LoadingPanel rows={8} label="Loading newly listed" />}

      {data && (
        <>
          <div className="divide-y divide-line/40">
            {data.coins.slice(0, limit).map((coin) => (
              <a
                key={coin.id}
                href={`https://www.coingecko.com/en/coins/${coin.id}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 py-2 px-1 hover:bg-raised/50 rounded transition-colors group"
              >
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-medium text-fg group-hover:text-gold transition-colors">
                    {coin.name}
                  </span>
                  <span className="ml-1.5 text-xs text-fg-faint font-mono uppercase">
                    {coin.symbol}
                  </span>
                </div>
                <span className="text-xs text-fg-faint shrink-0 tabular-nums">
                  {fmtAgo(coin.activatedAt)}
                </span>
              </a>
            ))}
          </div>
          <p className="mt-3 text-[10px] text-fg-faint">
            Source: CoinGecko /coins/list/new (Analyst+) · snapshot{" "}
            {fmtAgo(data.capturedAt)}
          </p>
        </>
      )}
    </Card>
  );
}
