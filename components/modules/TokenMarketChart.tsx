"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import useSWR from "swr";
import { Card } from "@/components/ui/Card";
import { TIMEFRAMES, type ChartPayload, type Timeframe } from "@/lib/chart-types";
const Line = dynamic(() => import("@/components/charts/PriceLineChart").then(m => m.PriceLineChart), { ssr: false });
const Candles = dynamic(() => import("@/components/charts/CandlestickChart").then(m => m.CandlestickChart), { ssr: false });
async function load(url: string): Promise<ChartPayload> {
  const response = await fetch(url); const data = await response.json();
  if (!response.ok) throw new Error(data.message ?? "Chart unavailable."); return data;
}
export function TokenMarketChart({ coinId, pool }: { coinId: string | null; pool: string | null }) {
  const [range, setRange] = useState<Timeframe>("7d");
  const [mode, setMode] = useState<"line" | "candles">("line");
  const [metric, setMetric] = useState("price");
  const [source, setSource] = useState<"coin" | "pool">(coinId ? "coin" : "pool");
  const target = source === "coin" && coinId ? `coin=${encodeURIComponent(coinId)}` : pool ? `pool=${encodeURIComponent(pool)}` : null;
  const { data, error, isLoading, mutate } = useSWR<ChartPayload>(target ? `/api/chart?${target}&tf=${range}` : null, load, { revalidateOnFocus: true, refreshInterval: 60_000 });
  const activeMetric = source === "pool" ? "price" : metric;
  const points = activeMetric === "cap" ? data?.marketCaps : activeMetric === "volume" ? data?.turnover24h : data?.series;
  const series = points?.map(point => ({ time: point.t, value: point.v })) ?? [];
  return <Card><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Market history</h2><div className="flex gap-2">{coinId && <button aria-pressed={source === "coin"} onClick={() => setSource("coin")} className={`rounded border px-3 py-1 text-xs ${source === "coin" ? "border-gold text-gold" : "border-line text-fg-soft"}`}>Coin aggregate</button>}{pool && <button aria-pressed={source === "pool"} onClick={() => setSource("pool")} className={`rounded border px-3 py-1 text-xs ${source === "pool" ? "border-gold text-gold" : "border-line text-fg-soft"}`}>Solana pool</button>}</div></div>
    <div className="my-4 flex flex-wrap justify-between gap-3"><div className="flex gap-2">{TIMEFRAMES.map(tf => <button key={tf} onClick={() => setRange(tf)} aria-pressed={range === tf} className={`rounded px-3 py-1 text-xs ${range === tf ? "bg-gold-muted text-gold" : "text-fg-soft"}`}>{tf}</button>)}</div><div className="flex gap-3 text-xs"><button disabled={activeMetric !== "price"} onClick={() => setMode("candles")} aria-pressed={mode === "candles"} className={mode === "candles" ? "text-gold" : "text-fg-soft"}>Candles</button><button onClick={() => setMode("line")} aria-pressed={mode === "line"} className={mode === "line" ? "text-gold" : "text-fg-soft"}>Price line</button></div></div>
    {source === "coin" && <label className="mb-4 flex items-center gap-3 text-xs text-fg-soft">Chart metric<select value={metric} onChange={event => { setMetric(event.target.value); setMode("line"); }} className="rounded border border-line bg-raised p-2 text-fg"><option value="price">Price · USD</option><option value="cap">Market cap · USD</option><option value="volume">Rolling 24h turnover · USD</option></select></label>}
    {!target ? <p className="py-8 text-sm text-fg-soft">No coin or pool history source is available.</p> : isLoading ? <div className="h-72 animate-pulse rounded bg-raised" aria-label="Loading market history" /> : error && !data ? <div role="alert" className="py-8 text-sm text-gold">History could not load. <button className="underline" onClick={() => mutate()}>Retry</button></div> : data && (mode === "candles" && activeMetric === "price" ? data.candles.length > 1 ? <Candles data={data.candles} height={320} showVolume={data.source === "pool"} /> : <p className="py-8 text-sm text-fg-soft">Not enough candles in this range.</p> : series.length > 1 ? <Line data={series} height={320} /> : <p className="py-8 text-sm text-fg-soft">Not enough price observations in this range.</p>)}
    {error && data && <p role="status" className="text-xs text-gold">Chart refresh delayed; showing the last successful history.</p>}
    {data && <p className="mt-4 text-xs leading-5 text-fg-faint">{data.source === "coin" ? "CoinGecko aggregate across venues. OHLC candle spacing is selected by the API; rolling 24h turnover is not displayed as candle volume." : "CoinGecko Solana pool OHLCV. Bars show traded USD volume for each candle. Pool history may be shorter than the selected range."} {data.candles.length} candles. Source as of {new Date(data.dataAsOf ?? data.capturedAt).toLocaleString()}. {data.stale ? "Delayed source reading." : "Data may be cached."}</p>}
    <p className="mt-2 text-xs text-fg-faint">Data by CoinGecko · Charts rendered with TradingView Lightweight Charts.</p>
  </Card>;
}
