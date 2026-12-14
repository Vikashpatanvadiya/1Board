/**
 * Chart types shared between server and browser.
 *
 * Kept separate from lib/analytics/charts.ts on purpose: that module reaches the
 * CoinGecko client, which imports node:fs for its disk cache. A client component
 * importing a type from there would drag the whole server chain into the browser
 * bundle and fail the build.
 */
import type { Candle, SeriesPoint } from "@/lib/types";

export type Timeframe = "24h" | "7d" | "30d" | "90d";
export const TIMEFRAMES: Timeframe[] = ["24h", "7d", "30d", "90d"];

/** Which kind of data the embed renders. */
export type EmbedChartType = "price" | "liquidity" | "holders";

/** Which combinations are valid per asset type. */
export const VALID_CHART_TYPES: Record<"coin" | "pool", EmbedChartType[]> = {
  coin:  ["price", "holders"],
  pool:  ["price", "liquidity", "holders"],
};

export function isTimeframe(v: string | null): v is Timeframe {
  return v === "24h" || v === "7d" || v === "30d" || v === "90d";
}

export function isEmbedChartType(v: string | null): v is EmbedChartType {
  return v === "price" || v === "liquidity" || v === "holders";
}

// ── Normalized series points ─────────────────────────────────────────────────

export interface OhlcvPoint {
  timestamp: number; // Unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volumeUsd: number;
}

export interface LiquidityPoint {
  timestamp: number; // Unix seconds
  liquidityUsd: number;
}

export interface HolderPoint {
  timestamp: number; // Unix seconds
  holders: number;
}

// ── Unified embed data payload ───────────────────────────────────────────────

export interface EmbedAsset {
  id: string;
  name: string;
  symbol: string;
  network: string; // "solana" or "coingecko"
}

export interface EmbedDataPayload {
  asset: EmbedAsset;
  chart: EmbedChartType;
  range: Timeframe;
  /** Populated for price charts. */
  ohlcv?: OhlcvPoint[];
  /** Populated for liquidity charts. */
  liquidity?: LiquidityPoint[];
  /** Populated for holder charts. */
  holderSeries?: HolderPoint[];
  latestValue: number | null;
  changePct: number | null;
  lastUpdated: string; // ISO
  stale: boolean;
  source: string;
  /** If historical data was not found, describe what is available from. */
  historyNote?: string;
}

// ── Legacy price-chart payload (kept for backward compatibility) ─────────────

export interface ChartPayload {
  label: string;
  timeframe: Timeframe;
  source: "coin" | "pool";
  candles: Candle[];
  series: SeriesPoint[];
  marketCaps?: SeriesPoint[];
  turnover24h?: SeriesPoint[];
  dataAsOf?: string;
  stale?: boolean;
  /** Latest price, for the embed header. */
  lastPrice: number;
  changePct: number | null;
  capturedAt: string;
  attribution: string;
}

