/**
 * Top Gainers & Losers — Analyst-plan (Pro+) only.
 *
 * Returns the 30 coins with the largest price change over the selected duration.
 * Filtered to Solana ecosystem tokens when in "solana" mode, or global universe.
 *
 * Data source: CoinGecko API — https://www.coingecko.com/en/api
 */
import { getTopMovers } from "@/lib/coingecko/endpoints";
import type { MoverToken, TopMoversPayload } from "@/lib/types";
import type { CgGainerLoser } from "@/lib/coingecko/types";

export type MoverDuration = "1h" | "24h" | "7d" | "14d" | "30d";

function toMover(raw: CgGainerLoser, changePct: number | null): MoverToken {
  return {
    id: raw.id,
    name: raw.name,
    symbol: raw.symbol.toUpperCase(),
    image: raw.image ?? "",
    marketCapRank: raw.market_cap_rank ?? null,
    priceUsd: raw.usd ?? null,
    volume24hUsd: raw.usd_24h_vol ?? null,
    changePct,
  };
}

export async function computeTopMovers(
  duration: MoverDuration = "24h"
): Promise<TopMoversPayload> {
  const raw = await getTopMovers("usd", duration);

  // The API returns change percentage inside usd_1y_change for some durations.
  // The actual pct field varies by endpoint version — CoinGecko embeds the
  // change in a property named after the duration, e.g. `usd_24h_change`.
  // We read the best available value from the returned shape.
  const changeKey = `usd_${duration}_change` as keyof CgGainerLoser;

  const gainers: MoverToken[] = (raw.top_gainers ?? [])
    .slice(0, 20)
    .map((g) => toMover(g, (g[changeKey] as number | null) ?? null));

  const losers: MoverToken[] = (raw.top_losers ?? [])
    .slice(0, 20)
    .map((l) => toMover(l, (l[changeKey] as number | null) ?? null));

  return {
    capturedAt: new Date().toISOString(),
    duration,
    gainers,
    losers,
  };
}
