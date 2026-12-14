"use client";

/**
 * Client-side data access.
 *
 * Every call goes to this app's own route handlers, never straight to
 * CoinGecko — the API key stays on the server, and the routes serve from
 * snapshots so the browser cannot burn the monthly call budget by refreshing.
 */
import { reportSource } from "@/lib/source-status";
import useSWR, { type SWRConfiguration } from "swr";
import type { ChartPayload, Timeframe } from "@/lib/chart-types";
import type {
  GlobalDefiPayload,
  MarketIntelPayload,
  NewsPayload,
  NewlyListedPayload,
  NarrativesPayload,
  Recap,
  RecapIndex,
  SurvivalPayload,
  TopMoversPayload,
  TreasuryPayload,
  TrendingPayload,
} from "@/lib/types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isMissingKey() {
    return this.code === "no_api_key";
  }
}

async function fetcher<T>(url: string): Promise<T> {
  let res: Response;
  try { res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(60_000) }); }
  catch (error) { reportSource(url, null, true); throw error; }
  if (!res.ok) {
    reportSource(url, null, true);
    let code = "http_error";
    let message = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      code = body.error ?? code;
      message = body.message ?? message;
    } catch {
      // non-JSON error body
    }
    throw new ApiError(res.status, code, message);
  }
  const data = await res.json();
  reportSource(url, data);
  return data as T;
}

/** Snapshot-backed data changes slowly; don't hammer it on focus. */
const SLOW: SWRConfiguration = {
  revalidateOnFocus: true,
  refreshInterval: 60_000,
  keepPreviousData: true,
  refreshWhenHidden: false,
  refreshWhenOffline: false,
  dedupingInterval: 10_000,
};

/** Pool-facing modules check more often while the tab is active. */
const LIVE: SWRConfiguration = {
  revalidateOnFocus: true,
  refreshInterval: 30_000,
  keepPreviousData: true,
  refreshWhenHidden: false,
  refreshWhenOffline: false,
  dedupingInterval: 10_000,
};

export function useSurvival(initialData?: SurvivalPayload) {
  return useSWR<SurvivalPayload, ApiError>("/api/survival", fetcher, { ...LIVE, fallbackData: initialData });
}

export function useNarratives() {
  return useSWR<NarrativesPayload, ApiError>("/api/narratives", fetcher, SLOW);
}

export function useNarrativesHistory() {
  return useSWR<{ weeks: import("@/lib/types").NarrativesWeeklySummary[] }, ApiError>(
    "/api/narratives/history",
    fetcher,
    SLOW
  );
}

export function useTreasury() {
  return useSWR<TreasuryPayload, ApiError>("/api/treasury", fetcher, SLOW);
}

export function useRecapIndex() {
  return useSWR<RecapIndex, ApiError>("/api/recap", fetcher, SLOW);
}

export function useRecap(date: string | null) {
  return useSWR<Recap, ApiError>(
    date ? `/api/recap?date=${date}` : null,
    fetcher,
    SLOW
  );
}

export function useChart(
  target: { coin: string } | { pool: string } | null,
  timeframe: Timeframe
) {
  const key = !target
    ? null
    : "coin" in target
      ? `/api/chart?coin=${encodeURIComponent(target.coin)}&tf=${timeframe}`
      : `/api/chart?pool=${encodeURIComponent(target.pool)}&tf=${timeframe}`;
  return useSWR<ChartPayload, ApiError>(key, fetcher, SLOW);
}

export interface UsagePayload {
  configured: boolean;
  plan: string;
  used?: number;
  limit?: number;
  remaining?: number | null;
  rpm?: number | null;
  cacheHits?: number;
  rateLimited?: number;
  authoritative?: boolean;
}

export function useUsage() {
  return useSWR<UsagePayload, ApiError>("/api/usage", fetcher, SLOW);
}

// ── Pro-only hooks ──

export function useMarketIntel() {
  return useSWR<MarketIntelPayload, ApiError>("/api/market-intel", fetcher, SLOW);
}

export type MoverDuration = "1h" | "24h" | "7d" | "14d" | "30d";

export function useTopMovers(duration: MoverDuration = "24h") {
  return useSWR<TopMoversPayload, ApiError>(
    `/api/top-movers?duration=${duration}`,
    fetcher,
    { ...SLOW, keepPreviousData: true }
  );
}

export function useNews() {
  return useSWR<NewsPayload, ApiError>("/api/news", fetcher, SLOW);
}

// ── Coin detail hook ──

export interface CoinDetailPayload {
  detail: import("@/lib/coingecko/types").CgCoinDetail;
  chart: import("@/lib/coingecko/types").CgMarketChart;
  insights: import("@/lib/coingecko/types").CgCoinInsight[];
}

export function useCoinDetail(coinId: string | null) {
  return useSWR<CoinDetailPayload, ApiError>(
    coinId ? `/api/coin/${coinId}` : null,
    fetcher,
    { revalidateOnFocus: true, refreshInterval: 60_000, keepPreviousData: false }
  );
}

// ── New Pro endpoints ──

export function useTrending() {
  return useSWR<TrendingPayload, ApiError>("/api/trending", fetcher, {
    ...SLOW,
    refreshInterval: 60_000,
  });
}

export function useNewlyListed() {
  return useSWR<NewlyListedPayload, ApiError>("/api/newly-listed", fetcher, SLOW);
}

export function useGlobalDefi() {
  return useSWR<GlobalDefiPayload, ApiError>("/api/global-defi", fetcher, SLOW);
}

export interface TrendingPoolsData {
  pools: {
    address: string;
    name: string;
    reserveUsd: number;
    volume24h: number;
    priceChange24h: number | null;
    dex: string;
    createdAt: string;
  }[];
  capturedAt: string;
}

export function useTrendingPools() {
  return useSWR<TrendingPoolsData, ApiError>("/api/trending-pools", fetcher, {
    ...SLOW,
    refreshInterval: 30_000,
  });
}
