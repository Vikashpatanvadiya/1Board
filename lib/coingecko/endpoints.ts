/**
 * Typed wrappers over the CoinGecko endpoints this dashboard uses.
 *
 * TTLs are chosen against the Demo plan's 10,000 calls/month budget: slow-moving
 * aggregates are cached for hours, the new-pool firehose for a minute.
 */
import { cgFetch, getPlan, type FetchOptions } from "./client";
import type {
  CgCategory,
  CgCoinDetail,
  CgCoinInsight,
  CgCoinOhlcRow,
  CgDexList,
  CgFearGreedChart,
  CgGlobal,
  CgGlobalDefi,
  CgGlobalMarketCapChart,
  CgMarket,
  CgMarketChart,
  CgNewCoin,
  CgNewsList,
  CgPoolList,
  CgPoolOhlcv,
  CgTopMovers,
  CgTreasury,
  CgTrending,
} from "./types";

export const SOLANA_NETWORK = "solana";

/** Max addresses the /pools/multi endpoint accepts in one call. */
export const MULTI_POOL_LIMIT = 30;

// ─────────────────── market data ───────────────────

export function getMarketsByIds(
  ids: string[],
  opts: FetchOptions = {}
): Promise<CgMarket[]> {
  return cgFetch<CgMarket[]>(
    "/coins/markets",
    {
      vs_currency: "usd",
      ids: ids.join(","),
      order: "market_cap_desc",
      per_page: 250,
      page: 1,
      sparkline: true,
      price_change_percentage: "1h,24h,7d,14d,30d",
    },
    { ttl: 900, staleOnError: true, ...opts }
  );
}

export function getMarketsByCategory(
  category: string,
  page = 1,
  opts: FetchOptions = {}
): Promise<CgMarket[]> {
  return cgFetch<CgMarket[]>(
    "/coins/markets",
    {
      vs_currency: "usd",
      category,
      order: "market_cap_desc",
      per_page: 250,
      page,
      sparkline: false,
      price_change_percentage: "1h,24h,7d,14d,30d",
    },
    { ttl: 1800, staleOnError: true, ...opts }
  );
}

export function getGlobal(opts: FetchOptions = {}): Promise<CgGlobal> {
  return cgFetch<CgGlobal>("/global", {}, { ttl: 900, staleOnError: true, ...opts });
}

export function getCategories(opts: FetchOptions = {}): Promise<CgCategory[]> {
  return cgFetch<CgCategory[]>(
    "/coins/categories",
    { order: "market_cap_desc" },
    { ttl: 3600, staleOnError: true, ...opts }
  );
}

export function getCoinOhlc(
  coinId: string,
  days: number,
  opts: FetchOptions = {}
): Promise<CgCoinOhlcRow[]> {
  return cgFetch<CgCoinOhlcRow[]>(
    `/coins/${coinId}/ohlc`,
    { vs_currency: "usd", days },
    { ttl: 600, staleOnError: true, ...opts }
  );
}

export function getCoinDetail(
  coinId: string,
  opts: FetchOptions = {}
): Promise<CgCoinDetail> {
  return cgFetch<CgCoinDetail>(
    `/coins/${coinId}`,
    {
      localization: false,
      tickers: true,
      market_data: true,
      community_data: false,
      developer_data: false,
      sparkline: false,
    },
    { ttl: 300, staleOnError: true, ...opts }
  );
}

/**
 * Per-coin insights (on-chain events, listings, notable transfers) — Analyst+.
 * Returns a plain array sorted newest-first.
 */
export function getCoinInsights(
  coinId: string,
  opts: FetchOptions = {}
): Promise<CgCoinInsight[]> {
  return cgFetch<CgCoinInsight[]>(
    "/insights",
    { coin_id: coinId },
    { ttl: 600, staleOnError: true, ...opts }
  );
}

export function getCoinMarketChart(
  coinId: string,
  days: number,
  opts: FetchOptions = {}
): Promise<CgMarketChart> {
  return cgFetch<CgMarketChart>(
    `/coins/${coinId}/market_chart`,
    { vs_currency: "usd", days, interval: days > 90 ? "daily" : "" },
    { ttl: 600, staleOnError: true, ...opts }
  );
}

// ─────────────────── public treasuries ───────────────────

export function getPublicTreasury(
  coinId: "bitcoin" | "ethereum" | "solana",
  opts: FetchOptions = {}
): Promise<CgTreasury> {
  return cgFetch<CgTreasury>(
    `/companies/public_treasury/${coinId}`,
    {},
    { ttl: 3600, staleOnError: true, ...opts }
  );
}

// ─────────────────── Solana onchain ───────────────────

/**
 * Newest Solana pools, 20 per page.
 *
 * Note: this feed moves fast — 10 pages span only a few minutes of Solana
 * block time. It is a sampling window, not a census. See lib/analytics/survival.ts.
 */
export function getNewPools(page = 1, opts: FetchOptions = {}): Promise<CgPoolList> {
  return cgFetch<CgPoolList>(
    `/onchain/networks/${SOLANA_NETWORK}/new_pools`,
    { page },
    { ttl: 60, ...opts }
  );
}

export function getTrendingPools(
  page = 1,
  opts: FetchOptions = {}
): Promise<CgPoolList> {
  return cgFetch<CgPoolList>(
    `/onchain/networks/${SOLANA_NETWORK}/trending_pools`,
    { page, duration: "24h" },
    { ttl: 600, staleOnError: true, ...opts }
  );
}

/**
 * Re-read up to 30 pools in a single call — the reason cohort tracking fits
 * inside the Demo plan's monthly budget.
 */
export function getPoolsMulti(
  addresses: string[],
  opts: FetchOptions = {}
): Promise<CgPoolList> {
  if (addresses.length === 0) return Promise.resolve({ data: [] });
  if (addresses.length > MULTI_POOL_LIMIT) {
    throw new Error(
      `getPoolsMulti accepts at most ${MULTI_POOL_LIMIT} addresses, got ${addresses.length}`
    );
  }
  return cgFetch<CgPoolList>(
    `/onchain/networks/${SOLANA_NETWORK}/pools/multi/${addresses.join(",")}`,
    {},
    { ttl: 60, ...opts }
  );
}

export function getPoolOhlcv(
  poolAddress: string,
  timeframe: "minute" | "hour" | "day",
  aggregate: number,
  limit: number,
  opts: FetchOptions = {}
): Promise<CgPoolOhlcv> {
  return cgFetch<CgPoolOhlcv>(
    `/onchain/networks/${SOLANA_NETWORK}/pools/${poolAddress}/ohlcv/${timeframe}`,
    { aggregate, limit, currency: "usd" },
    { ttl: 300, staleOnError: true, ...opts }
  );
}

export function getSolanaDexes(opts: FetchOptions = {}): Promise<CgDexList> {
  return cgFetch<CgDexList>(
    `/onchain/networks/${SOLANA_NETWORK}/dexes`,
    {},
    { ttl: 86_400, staleOnError: true, ...opts }
  );
}

// ─────────────────── Analyst-plan only ───────────────────

/** True when the key in use can reach megafilter / holder endpoints. */
export function hasAnalystAccess(): boolean {
  return getPlan() === "pro";
}

/**
 * Onchain megafilter — Analyst plan and above. With it, survival cohorts can be
 * queried directly by pool creation time instead of sampled forward in time.
 */
export function getMegafilter(
  params: Record<string, string | number>,
  opts: FetchOptions = {}
): Promise<CgPoolList> {
  return cgFetch<CgPoolList>(
    "/onchain/pools/megafilter",
    { networks: SOLANA_NETWORK, ...params },
    { ttl: 300, staleOnError: true, ...opts }
  );
}

/**
 * Historical global fear & greed index — Analyst plan and above.
 * @param days number of days of history (default 30, max 365)
 */
export function getFearAndGreedChart(
  days = 30,
  opts: FetchOptions = {}
): Promise<CgFearGreedChart> {
  return cgFetch<CgFearGreedChart>(
    "/global/fear_and_greed_chart",
    { days },
    { ttl: 3600, staleOnError: true, ...opts }
  );
}

/**
 * Historical global market cap and volume — Analyst plan and above.
 * @param days number of days of history (default 30, max 365)
 */
export function getGlobalMarketCapChart(
  days = 30,
  opts: FetchOptions = {}
): Promise<CgGlobalMarketCapChart> {
  return cgFetch<CgGlobalMarketCapChart>(
    "/global/market_cap_chart",
    { days },
    { ttl: 3600, staleOnError: true, ...opts }
  );
}

/**
 * Top 30 gainers and losers over the last 24h — Analyst plan and above.
 * vs_currency defaults to "usd"; duration defaults to "24h".
 */
export function getTopMovers(
  vs_currency = "usd",
  duration: "1h" | "24h" | "7d" | "14d" | "30d" = "24h",
  opts: FetchOptions = {}
): Promise<CgTopMovers> {
  return cgFetch<CgTopMovers>(
    "/coins/top_gainers_losers",
    { vs_currency, duration, top_coins: 1000 },
    { ttl: 600, staleOnError: true, ...opts }
  );
}

/**
 * Latest crypto news articles from CoinGecko — Analyst plan and above.
 * @param page  pagination page (default 1)
 */
export function getCryptoNews(
  page = 1,
  opts: FetchOptions = {}
): Promise<CgNewsList> {
  return cgFetch<CgNewsList>(
    "/news",
    { page },
    { ttl: 900, staleOnError: true, ...opts }
  );
}

/**
 * OHLC chart within a custom date range — Analyst plan and above.
 * Returns coarser granularity than the demo /ohlc endpoint.
 */
export function getCoinOhlcRange(
  coinId: string,
  from: number,
  to: number,
  opts: FetchOptions = {}
): Promise<CgCoinOhlcRow[]> {
  return cgFetch<CgCoinOhlcRow[]>(
    `/coins/${coinId}/ohlc/range`,
    { vs_currency: "usd", from, to, interval: "daily" },
    { ttl: 600, staleOnError: true, ...opts }
  );
}

/**
 * Trending coins, NFTs and categories in the last 24h.
 * Available on all paid plans.
 */
export function getTrending(opts: FetchOptions = {}): Promise<CgTrending> {
  return cgFetch<CgTrending>(
    "/search/trending",
    {},
    { ttl: 600, staleOnError: true, ...opts }
  );
}

/**
 * Latest 200 coins recently listed on CoinGecko — Analyst plan and above.
 */
export function getNewlyListedCoins(opts: FetchOptions = {}): Promise<CgNewCoin[]> {
  return cgFetch<CgNewCoin[]>(
    "/coins/list/new",
    {},
    { ttl: 1800, staleOnError: true, ...opts }
  );
}

/**
 * Global DeFi market data — available on all paid plans.
 */
export function getGlobalDefi(opts: FetchOptions = {}): Promise<CgGlobalDefi> {
  return cgFetch<CgGlobalDefi>(
    "/global/decentralized_finance_defi",
    {},
    { ttl: 900, staleOnError: true, ...opts }
  );
}

// ─────────────────── Terminal — token resolution & on-chain data ───────────────────

/**
 * Resolve a token by Solana contract address → CoinGecko coin metadata.
 * Returns null-safe 404 when the token is not listed on CoinGecko.
 */
export function getTokenByContract(
  mintAddress: string,
  opts: FetchOptions = {}
): Promise<CgCoinDetail> {
  return cgFetch<CgCoinDetail>(
    `/coins/solana/contract/${mintAddress}`,
    {
      localization: false,
      tickers: false,
      market_data: true,
      community_data: false,
      developer_data: false,
      sparkline: false,
    },
    { ttl: 300, staleOnError: true, ...opts }
  );
}

/**
 * On-chain token info (price, liquidity, volume) by contract address.
 * Does not require a CoinGecko coin listing.
 */
export function getTokenInfo(
  mintAddress: string,
  opts: FetchOptions = {}
) {
  return cgFetch<{ data: { id: string; type: string; attributes: Record<string, unknown>; relationships: Record<string, unknown> } }>(
    `/onchain/networks/${SOLANA_NETWORK}/tokens/${mintAddress}`,
    {},
    { ttl: 120, staleOnError: true, ...opts }
  );
}

/**
 * Top pools for a Solana token by contract address — one page.
 * Use getAllTokenPools() to paginate all pages.
 */
export function getTokenPools(
  mintAddress: string,
  page = 1,
  opts: FetchOptions = {}
): Promise<CgPoolList> {
  return cgFetch<CgPoolList>(
    `/onchain/networks/${SOLANA_NETWORK}/tokens/${mintAddress}/pools`,
    { page },
    { ttl: 120, staleOnError: true, ...opts }
  );
}

/**
 * Fetches ALL pools for a token across all pages (up to maxPages).
 * Deduplicates by pool address. This is the correct function for
 * computing total liquidity — do NOT use a single getTokenPools call.
 */
export async function getAllTokenPools(
  mintAddress: string,
  maxPages = 10,
  opts: FetchOptions = {}
): Promise<CgPoolList> {
  const seen = new Set<string>();
  const all: import("./types").CgPool[] = [];

  for (let page = 1; page <= maxPages; page++) {
    let result: CgPoolList;
    try {
      result = await getTokenPools(mintAddress, page, opts);
    } catch {
      break; // stop on error — return what we have
    }

    const pools = result.data ?? [];
    if (pools.length === 0) break;

    for (const p of pools) {
      const addr = p.attributes.address;
      if (!addr || seen.has(addr)) continue;
      seen.add(addr);
      all.push(p);
    }

    if (pools.length < 20) break; // last page
  }

  return { data: all };
}

/**
 * Top token holders by contract address — Analyst plan and above.
 *
 * Actual response shape (verified 2026-12):
 *   { data: { attributes: { holders: [{ rank, address, label, amount, percentage, value }][] } } }
 *   percentage is a string like "10.6207"
 */
export function getTopHolders(
  mintAddress: string,
  opts: FetchOptions = {}
) {
  return cgFetch<{
    data: {
      id: string;
      type: string;
      attributes: {
        last_updated_at: string;
        holders: {
          rank: number;
          address: string;
          label: string | null;
          amount: string;
          percentage: string;  // string, not number!
          value: string;
        }[];
      };
    };
  }>(
    `/onchain/networks/${SOLANA_NETWORK}/tokens/${mintAddress}/top_holders`,
    {},
    { ttl: 3600, staleOnError: true, ...opts }
  );
}

/**
 * Historical holder count chart — Analyst plan and above.
 *
 * Actual response shape (verified 2026-12):
 *   { data: { attributes: { token_holders_list: [ISO-string, count][] } } }
 *   NOT holders_history!
 */
export function getHoldersChart(
  mintAddress: string,
  opts: FetchOptions = {}
) {
  return cgFetch<{
    data: {
      attributes: {
        // Real field name is token_holders_list, not holders_history
        token_holders_list: [string, number][];
      };
    };
  }>(
    `/onchain/networks/${SOLANA_NETWORK}/tokens/${mintAddress}/holders_chart`,
    {},
    { ttl: 3600, staleOnError: true, ...opts }
  );
}
