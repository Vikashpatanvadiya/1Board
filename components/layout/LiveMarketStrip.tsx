"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { fmtPrice, fmtPct } from "@/lib/format";
interface Reading {
  checkedAt: string;
  refreshSeconds: number;
  stale: boolean;
  coins: {
    id: string;
    symbol: string;
    price: number | null;
    change24h: number | null;
    sourceUpdatedAt: string | null;
  }[];
}
async function load(url: string): Promise<Reading> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error("Live feed unavailable");
  return response.json();
}
export function LiveMarketStrip() {
  const { data, error, isValidating } = useSWR<Reading>(
    "/api/live-market",
    load,
    {
      refreshInterval: (reading) => (reading?.refreshSeconds ?? 30) * 1000,
      revalidateOnFocus: true,
      refreshWhenHidden: false,
      refreshWhenOffline: false,
      dedupingInterval: 10_000,
    },
  );
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const ages =
    data?.coins.flatMap((coin) =>
      coin.sourceUpdatedAt && Number.isFinite(Date.parse(coin.sourceUpdatedAt))
        ? [
            Math.max(
              0,
              Math.floor((now - Date.parse(coin.sourceUpdatedAt)) / 1000),
            ),
          ]
        : [],
    ) ?? [];
  const stale =
    !!error ||
    data?.stale ||
    (!!data && now - Date.parse(data.checkedAt) > data.refreshSeconds * 2500);
  return (
    <div className="border-b border-line bg-panel/50 px-4 md:px-8">
      <div className="flex items-center gap-6 overflow-x-auto whitespace-nowrap text-xs">
        <span className="flex min-h-12 shrink-0 items-center gap-2 text-fg-soft">
          <span
            className={`size-1.5 rounded-full ${stale ? "bg-gold" : data ? "bg-positive" : "bg-fg-faint"}`}
          />
          {stale
            ? "Feed delayed"
            : !data
              ? "Connecting"
              : isValidating
                ? "Updating"
                : "Market feed"}
        </span>
        {data?.coins.map((coin) => (
          <Link
            href={`/coins/${coin.id}`}
            key={coin.id}
            className="flex min-h-12 items-center gap-2 font-mono hover:text-fg"
          >
            <span className="uppercase text-fg-soft">{coin.symbol}</span>
            <span>{coin.price === null ? "—" : fmtPrice(coin.price)}</span>
            <span
              className={
                coin.change24h === null
                  ? "text-fg-faint"
                  : coin.change24h < 0
                    ? "text-negative"
                    : "text-positive"
              }
            >
              {coin.change24h === null ? "—" : fmtPct(coin.change24h)}
            </span>
          </Link>
        ))}
        {!data && (
          <span className="text-fg-faint">
            {error
              ? "Reconnecting to CoinGecko…"
              : "Loading reported market prices…"}
          </span>
        )}
      </div>
      <details className="pb-2 text-[11px] text-fg-faint">
        <summary className="w-fit min-h-6">About this feed</summary>
        <p className="pb-2 leading-5">
          CoinGecko prices checked every {data?.refreshSeconds ?? 30}s
          {ages.length
            ? ` · oldest source reading ${Math.max(...ages)}s ago`
            : ""}
          . Price changes are over 24 hours. Each workspace has its own refresh
          status.
        </p>
      </details>
    </div>
  );
}
