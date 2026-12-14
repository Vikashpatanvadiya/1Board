"use client";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { fmtPrice, fmtPct } from "@/lib/format";
interface Reading { checkedAt: string; refreshSeconds: number; stale: boolean; coins: { id: string; symbol: string; price: number | null; change24h: number | null; sourceUpdatedAt: string | null }[] }
async function load(url: string): Promise<Reading> { const response = await fetch(url, { cache: "no-store" }); if (!response.ok) throw new Error("Live feed unavailable"); return response.json(); }
export function LiveMarketStrip() {
  const { data, error, isValidating } = useSWR<Reading>("/api/live-market", load, { refreshInterval: reading => (reading?.refreshSeconds ?? 30) * 1000, revalidateOnFocus: true, refreshWhenHidden: false, refreshWhenOffline: false, dedupingInterval: 10_000 });
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const ages = data?.coins.flatMap(coin => coin.sourceUpdatedAt && Number.isFinite(Date.parse(coin.sourceUpdatedAt)) ? [Math.max(0, Math.floor((now - Date.parse(coin.sourceUpdatedAt)) / 1000))] : []) ?? [];
  const stale = !!error || data?.stale || (!!data && now - Date.parse(data.checkedAt) > data.refreshSeconds * 2500);
  return <div className="border-b border-line bg-panel px-4 py-2 md:px-6"><div className="flex items-center gap-5 overflow-x-auto whitespace-nowrap text-xs"><span className={`flex shrink-0 items-center gap-2 ${stale ? "text-gold" : "text-fg-soft"}`}><span className={`h-2 w-2 rounded-full ${stale ? "bg-gold" : "bg-positive"}`} />{stale ? "Feed delayed" : isValidating ? "Checking CoinGecko…" : "Auto-updating"}</span>{data?.coins.map(coin => <span key={coin.id} className="flex gap-2 font-mono"><strong className="uppercase text-fg">{coin.symbol}</strong><span>{coin.price === null ? "—" : fmtPrice(coin.price)}</span><span className={coin.change24h !== null && coin.change24h < 0 ? "text-negative" : "text-positive"}>{coin.change24h === null ? "—" : fmtPct(coin.change24h)}</span></span>)}{!data && <span className="text-fg-faint">{error ? "CoinGecko is unavailable; reconnecting automatically." : "Loading market readings…"}</span>}</div><p className="mt-1 text-[10px] text-fg-faint">CoinGecko prices · 24h changes · checks every {data?.refreshSeconds ?? 30}s while visible{ages.length ? ` · oldest source reading ${Math.max(...ages)}s ago` : ""}. Prices change when the source updates.</p></div>;
}
