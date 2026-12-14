/**
 * Trending coins, NFTs and categories — /search/trending.
 *
 * CoinGecko updates this every 10–15 minutes. The 24h window captures what
 * the market is actually searching for right now, which is the most direct
 * signal of narrative momentum available without an ML model.
 *
 * Data source: CoinGecko API — https://www.coingecko.com/en/api
 */
import { getTrending } from "@/lib/coingecko/endpoints";
import type {
  TrendingCoinItem,
  TrendingNftItem,
  TrendingCategoryItem,
  TrendingPayload,
} from "@/lib/types";

function parsePrice(raw: number | string | undefined): number | null {
  if (raw === undefined || raw === null) return null;
  const n = typeof raw === "string" ? parseFloat(raw.replace(/[^0-9.-]/g, "")) : raw;
  return Number.isFinite(n) ? n : null;
}

export async function computeTrending(): Promise<TrendingPayload> {
  const raw = await getTrending();

  const coins: TrendingCoinItem[] = (raw.coins ?? []).map((c) => ({
    id: c.item.id,
    name: c.item.name,
    symbol: c.item.symbol.toUpperCase(),
    marketCapRank: c.item.market_cap_rank ?? 0,
    thumb: c.item.thumb ?? "",
    priceBtc: c.item.price_btc ?? 0,
    priceUsd: parsePrice(c.item.data?.price),
    change24hPct: c.item.data?.price_change_percentage_24h?.usd ?? null,
    score: c.item.score ?? 0,
  }));

  const nfts: TrendingNftItem[] = (raw.nfts ?? []).map((n) => ({
    id: n.id,
    name: n.name,
    symbol: n.symbol,
    thumb: n.thumb ?? "",
    floorPriceNative: n.floor_price_in_native_currency ?? 0,
    floorChange24hPct: n.floor_price_24h_percentage_change ?? 0,
    nativeCurrency: n.native_currency_symbol?.toUpperCase() ?? "",
  }));

  const categories: TrendingCategoryItem[] = (raw.categories ?? []).map((cat) => ({
    id: cat.id,
    name: cat.name,
    slug: cat.slug ?? "",
    marketCapChangePct24h: cat.data?.market_cap_change_percentage_24h?.usd ?? 0,
    marketCap: cat.data?.market_cap ?? 0,
    coinsCount: cat.coins_count ?? 0,
  }));

  return {
    capturedAt: new Date().toISOString(),
    coins,
    nfts,
    categories,
  };
}
