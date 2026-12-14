/**
 * Core types for the Long-Tail Terminal.
 *
 * Every score is deterministic — same inputs, same output.
 * Thresholds are frozen once shipped so report cards stay stable.
 */

export type Verdict = "survivor" | "watch" | "risky" | "avoid" | "unknown";

export interface SurvivalScore {
  /** 0–100, null if not enough data */
  score: number | null;
  liquidityRetention: number | null;
  holderGrowthNorm: number | null;
  ageFactor: number | null;
  volumeRetention: number | null;
  status: "scoring" | "scored" | "insufficient_data";
  reasons: string[];
}

export interface ConcentrationScore {
  top10Pct: number | null; // 0–1
  top50Pct: number | null;
  lpWalletPct: number | null;
  holderCount: number | null;
  risk: "low" | "medium" | "high" | "unknown";
}

export interface DeployerHistory {
  address: string | null;
  priorLaunches: number;
  survivors: number;
  deadWithin7d: number;
  unverified: number;
  /** null when fewer than 3 classified launches */
  trustRatio: number | null;
  status: "known" | "unknown" | "first_launch";
  reason: string;
}

/** Wash-trade heuristic flags. Informational only — not part of the verdict. */
export interface WashFlags {
  volumeOverLiquidity: boolean;    // 24h volume > 20× liquidity
  volumeSpike: boolean;            // volume spike > 5× 7d avg while holder count flat/falling
  volumeToMcap: boolean;           // volume / market cap > 3
  details: string[];               // human-readable flag lines
}

export interface TokenVerdict {
  mint: string;
  coinId: string | null;
  name: string | null;
  symbol: string | null;
  logoUrl: string | null;
  priceUsd: number | null;
  change24h: number | null;
  marketCap: number | null;
  fdv: number | null;
  volume24h: number | null;
  liquidityUsd: number | null;
  /** Deepest observed pool, as distinct from liquidity summed across pools. */
  primaryPoolAddress?: string | null;
  primaryPoolDex?: string | null;
  primaryPoolReserveUsd?: number | null;
  primaryPoolVolume24hUsd?: number | null;
  /** Largest indexed pools by reserves; limited to the first 200 indexed pools. */
  poolCapacity?: Array<{ address: string; dex: string | null; reserveUsd: number; volume24hUsd: number | null }>;
  indexedPoolCount?: number;
  poolCoverage?: { complete: boolean; reason: string; pagesFetched: number };
  provenance?: { oldestFetchedAt: string; cacheUsed: boolean };
  exitPools?: Array<{ address: string; dex: string | null; reserveUsd: number; volume24hUsd: number | null }>;
  bestScreenedPool?: { address: string; dex: string | null; reserveUsd: number; volume24hUsd: number; screenedCapacityUsd: number } | null;
  /** ISO string of when the primary (max-reserve) pool was created. */
  primaryPoolCreatedAt: string | null;
  /** ISO string of when the token was first seen on-chain (from DAS / signatures). null if unresolvable. */
  tokenFirstSeen: string | null;
  verdict: Verdict;
  rankScore: number | null;
  survival: SurvivalScore;
  concentration: ConcentrationScore;
  deployer: DeployerHistory;
  washFlags: WashFlags | null;
  headline: string;
  sector: string | null;
  /** CoinGecko / Helius endpoint paths used — shown on the report card for attribution */
  sources: string[];
  generatedAt: string;
  stale: boolean;
}

/** Lightweight version stored in the Radar snapshot — full verdict fetched on demand */
export interface RadarRow {
  poolAddress?: string;
  volume24hUsd?: number | null;
  mint: string;
  coinId: string | null;
  name: string | null;
  symbol: string | null;
  logoUrl: string | null;
  priceUsd: number | null;
  change24h: number | null;
  liquidityUsd: number | null;
  liquidityRetention: number | null;
  top10Pct: number | null;
  sector: string | null;
  survivalScore: number | null;
  verdict: Verdict;
  rankScore: number | null;
  ageHours: number;
  createdAt: string;
  launchpad: string;
}

export interface RadarPayload {
  scoreVersion?: number;
  capturedAt: string;
  rows: RadarRow[];
}

export interface ResolveResult {
  mint: string;
  coinId: string | null;
  hasPools: boolean;
  name: string | null;
  symbol: string | null;
  logoUrl: string | null;
}
