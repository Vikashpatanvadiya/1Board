import { NextResponse } from "next/server";
import { getMarketsByIds } from "@/lib/coingecko/endpoints";
import { getPlan } from "@/lib/coingecko/client";
import { liveRefresh } from "@/lib/server/live-refresh";

export const dynamic = "force-dynamic";
type Reading = { checkedAt: string; refreshSeconds: number; coins: { id: string; symbol: string; price: number | null; change24h: number | null; sourceUpdatedAt: string | null }[] };
let last: Reading | null = null;
export async function GET() {
  const refreshSeconds = getPlan() === "pro" ? 30 : 120;
  try {
    if (!last || Date.now() - Date.parse(last.checkedAt) >= refreshSeconds * 1000) {
      last = await liveRefresh("market-strip", async () => {
        const coins = await getMarketsByIds(["solana", "jupiter-exchange-solana", "bonk", "jito-governance-token", "raydium", "pyth-network"], { noCache: true, staleOnError: false });
        return { checkedAt: new Date().toISOString(), refreshSeconds, coins: coins.map(coin => ({ id: coin.id, symbol: coin.symbol, price: coin.current_price ?? null, change24h: coin.price_change_percentage_24h ?? null, sourceUpdatedAt: coin.last_updated ?? null })) };
      });
    }
    return NextResponse.json({ ...last, stale: false }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    if (last) return NextResponse.json({ ...last, stale: true }, { headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({ error: "CoinGecko live market unavailable." }, { status: 503 });
  }
}
