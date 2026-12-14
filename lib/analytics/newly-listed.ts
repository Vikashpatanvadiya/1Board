/**
 * Recently listed coins — /coins/list/new (Analyst+).
 *
 * CoinGecko returns the latest 200 coins by listing date. This is a leading
 * indicator of new narratives — tokens often appear here 1–3 days before they
 * show up in search trending.
 *
 * Data source: CoinGecko API — https://www.coingecko.com/en/api
 */
import { getNewlyListedCoins } from "@/lib/coingecko/endpoints";
import type { NewlyListedCoin, NewlyListedPayload } from "@/lib/types";

export async function computeNewlyListed(): Promise<NewlyListedPayload> {
  const raw = await getNewlyListedCoins();

  const coins: NewlyListedCoin[] = (raw ?? [])
    .slice(0, 50) // cap at 50 for display
    .map((c) => ({
      id: c.id,
      symbol: c.symbol.toUpperCase(),
      name: c.name,
      activatedAt: new Date(c.activated_at * 1000).toISOString(),
    }));

  return {
    capturedAt: new Date().toISOString(),
    coins,
  };
}
