"use client";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import type Coingecko from "@coingecko/coingecko-typescript";

type Result = { coins: Coingecko.Coins.MarketGetResponse; capturedAt: string; note: string; filters: { cap: number; volume: number; page: number } };
export default function DiscoverPage() {
  const [cap, setCap] = useState("100000000"); const [volume, setVolume] = useState("100000");
  const [data, setData] = useState<Result | null>(null); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function run(page = 1) {
    setBusy(true); setError("");
    try { const query = new URLSearchParams({ cap: page === 1 ? cap : String(data!.filters.cap), volume: page === 1 ? volume : String(data!.filters.volume), page: String(page) }); const response = await fetch(`/api/discover?${query}`); const body = await response.json(); if (!response.ok) throw new Error(body.error); setData(body); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Discovery failed."); } finally { setBusy(false); }
  }
  return <div className="space-y-5"><h1 className="text-3xl font-bold">Solana Discovery</h1><p className="max-w-3xl text-sm leading-6 text-fg-soft">Find smaller listed Solana assets with meaningful reported turnover, then investigate their pool capacity in Exit Lab. Powered by CoinGecko Coins Megafilter · Analyst access required.</p>
    <Card><form className="flex flex-wrap items-end gap-4" onSubmit={event => { event.preventDefault(); void run(); }}><label className="text-sm">Maximum market cap USD<input type="number" required min="1" value={cap} onChange={event => setCap(event.target.value)} className="mt-2 block rounded border border-line bg-raised p-2" /></label><label className="text-sm">Minimum 24h volume USD<input type="number" required min="0" value={volume} onChange={event => setVolume(event.target.value)} className="mt-2 block rounded border border-line bg-raised p-2" /></label><button disabled={busy} className="rounded bg-gold px-4 py-2 text-black disabled:opacity-40">{busy ? "Screening…" : "Find candidates"}</button></form></Card>
    {error && <p role="alert" className="text-gold">{error}</p>}
    {data && <Card><p className="mb-4 text-xs text-fg-faint">Applied: cap ≤ ${data.filters.cap.toLocaleString()}, volume ≥ ${data.filters.volume.toLocaleString()} · page {data.filters.page}. {data.note}</p><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="p-3">Asset</th><th>Market cap</th><th>Volume / cap</th><th>24h change</th><th>Next step</th></tr></thead><tbody>{data.coins.map(coin => <tr key={coin.id} className="border-t border-line"><td className="p-3">{coin.name} ({coin.symbol})</td><td>{coin.market_cap == null ? "Unknown" : `$${coin.market_cap.toLocaleString()}`}</td><td>{coin.market_cap && coin.total_volume != null ? `${(coin.total_volume / coin.market_cap).toFixed(2)}×` : "Unknown"}</td><td>{coin.price_change_percentage_24h == null ? "—" : `${coin.price_change_percentage_24h.toFixed(1)}%`}</td><td><a href={`/api/discover/inspect?coin=${encodeURIComponent(coin.id ?? "")}`} className="text-gold hover:underline">Inspect mint →</a></td></tr>)}</tbody></table></div>{!data.coins.length && <p className="py-4 text-sm">No coins match these filters.</p>}<div className="mt-4 flex gap-4"><button disabled={busy || data.filters.page <= 1} onClick={() => run(data.filters.page - 1)} className="text-gold disabled:opacity-40">Previous</button><button disabled={busy || data.coins.length < 20} onClick={() => run(data.filters.page + 1)} className="text-gold disabled:opacity-40">Next</button></div><p className="mt-4 text-xs text-fg-faint">Volume / cap describes turnover intensity; it does not establish organic demand or available exit liquidity. Data by CoinGecko.</p></Card>}
  </div>;
}
