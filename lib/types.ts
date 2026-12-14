// ── Survival Module ──
/** Age checkpoints a cohort is measured at. */
export type CheckpointLabel = "1h" | "6h" | "24h" | "7d" | "30d";

export interface SurvivalRate {
  label: CheckpointLabel;
  /**
   * Share of the cohort still holding the liquidity floor at this age.
   * `null` means no pool we track has reached this age yet — the dashboard
   * renders that as "accruing", never as a number.
   */
  pct: number | null;
  /** Share still actually trading (volume above the activity floor). */
  activePct: number | null;
  /** Pools that have reached this age, i.e. the denominator. */
  sampleSize: number;
}

export interface CurvePoint {
  day: number;
  pct: number | null;
  sampleSize: number;
}

export interface SurvivalRow {
  /** CoinGecko DEX id, e.g. "pump-fun". */
  launchpad: string;
  /** Display name, e.g. "Pump.fun". */
  launchpadLabel: string;
  totalTokens: number;
  avgInitialLiquidity: number;
  medianInitialLiquidity: number;
  rates: SurvivalRate[];
  curve: CurvePoint[];
}

export interface LivePool {
  id: string;
  address: string;
  name: string;
  symbol: string;
  baseTokenAddress: string;
  launchpad: string;
  launchpadLabel: string;
  initialLiquidity: number;
  currentLiquidity: number;
  priceUsd: number | null;
  volume24hUsd: number;
  txns24h: number;
  uniqueTraders24h: number;
  createdAt: string;
  ageMinutes: number;
  age: string;
  status: "alive" | "dead" | "new";
}

/**
 * How the survival numbers were produced. Rendered in the UI because the
 * sampling design is load-bearing for how the figures should be read.
 */
export interface SurvivalMeta {
  capturedAt: string;
  trackingSince: string | null;
  poolsTracked: number;
  captureRuns: number;
  liquidityFloorUsd: number;
  activityFloorUsd: number;
  /** Checkpoints that have at least one matured pool. */
  matureCheckpoints: CheckpointLabel[];
  /** Plain-English description of the sampling window. */
  samplingNote: string;
  /** True when the Analyst-only megafilter was used instead of sampling. */
  usedMegafilter: boolean;
}

export interface SurvivalPayload {
  meta: SurvivalMeta;
  rows: SurvivalRow[];
  overall: SurvivalRow;
  livePools: LivePool[];
}

// ── Narratives Module ──
/** One point on the sector-share chart. Keys beyond `week` are sector shares. */
export interface SectorWeek {
  week: string;
  [sector: string]: number | string;
}

export interface SectorWow {
  sector: string;
  marketCap: number;
  /** Market-cap-weighted 7d price change of the sector's constituents. */
  change7dPct: number;
  volume: number;
  /**
   * 24h volume change. Needs two collector runs a day apart, so it is null
   * until the history snapshot has a comparison point.
   */
  volumeChangePct: number | null;
  /** Share of the tracked Solana universe, now. */
  dominancePct: number;
  /** Share change over 7 days, in percentage points — the rotation signal. */
  shareChange7dPp: number | null;
  coinCount: number;
}

export interface SectorToken {
  id: string;
  name: string;
  symbol: string;
  marketCap: number;
  price: number;
  change7dPct: number;
  change24hPct: number;
  spark: number[];
}

export interface NarrativesMeta {
  capturedAt: string;
  /** Total market cap of the curated Solana universe. */
  universeMarketCap: number;
  /** SOL spot, tracked as the reference asset rather than a sector member. */
  solPrice: number | null;
  solChange24hPct: number | null;
  coinsTracked: number;
  /** Curated ids the API did not return — surfaced so the list can be fixed. */
  unmatchedIds: string[];
  methodology: string;
}

export interface NarrativesPayload {
  meta: NarrativesMeta;
  weeks: SectorWeek[];
  wow: SectorWow[];
  tokensBySector: Record<string, SectorToken[]>;
  note: string;
  /** Sector with the highest positive share-change this week. */
  dominantSector: string | null;
  /**
   * Σ|Δshare| across all sectors, expressed as a 0–100 score.
   * Raw value is fractional (0–1); multiply by 100 for display.
   * High values (> 30) indicate strong rotation between sectors.
   */
  rotationScore: number;
  /**
   * Solana on-chain Memo transaction id containing the weekly proof hash.
   * Null until the memo transaction has been submitted.
   */
  memoTxid: string | null;
}

/** One weekly summary stored in the history snapshot. */
export interface NarrativesWeeklySummary {
  expectedProofHash?: string;
  week: string;         // ISO week string "YYYY-WNN"
  capturedAt: string;
  dominantSector: string | null;
  rotationScore: number;
  sectors: {
    sector: string;
    capUsd: number;
    share: number;
    deltaSharePp: number | null;
    deltaCapPct: number;
  }[];
  memoTxid: string | null;
}

export interface NarrativesHistoryPayload {
  weeks: NarrativesWeeklySummary[];
}

// ── Treasury Module ──
export interface Holding {
  /** Display ticker, e.g. "SOL". */
  coin: string;
  /** CoinGecko coin id, e.g. "solana". */
  coinId: string;
  amount: number;
  price: number;
  value: number;
  /** Aggregate USD paid. null when CoinGecko has no entry value on file. */
  costBasis: number | null;
  /** Price at which this holding breaks even. null without a cost basis. */
  breakEvenPrice: number | null;
  pnl: number | null;
  pnlPct: number | null;
  /** Share of the coin's total supply held. */
  supplyPct: number;
}

export interface Entity {
  id: string;
  name: string;
  ticker: string;
  country: string;
  type: "public_company";
  holdings: Holding[];
  totalValue: number;
  totalCostBasis: number | null;
  unrealizedPnl: number | null;
  pnlPct: number | null;
  /** Coin making up most of this entity's reported holdings. */
  primaryCoin: string;
  /** True when no holding has a cost basis, so P&L cannot be computed. */
  costBasisUnknown: boolean;
}

/** Holdings value against cost basis over time, from coin price history. */
export interface TreasuryHistoryPoint {
  t: string;
  value: number;
  costBasis: number | null;
}

export interface TreasuryCoinTotals {
  coinId: string;
  coin: string;
  price: number;
  totalHoldings: number;
  totalValueUsd: number;
  marketCapDominance: number;
  companyCount: number;
}

export interface TreasuryMeta {
  capturedAt: string;
  coins: TreasuryCoinTotals[];
  entityCount: number;
  withCostBasis: number;
  methodology: string;
}

export interface TreasuryPayload {
  meta: TreasuryMeta;
  entities: Entity[];
}

// ── Recap Module ──
export interface ScriptSegment {
  time: string;
  label: string;
  text: string;
}

export interface RecapToken {
  id: string;
  name: string;
  symbol: string;
  change24h: number;
  price: number;
  marketCap: number;
}

export interface NewPool {
  name: string;
  address: string;
  launchpad: string;
  liquidity: number;
  volume24hUsd: number;
  createdAt: string;
}

export interface Recap {
  date: string;
  capturedAt: string;
  solPrice: number;
  solChange24h: number;
  solMarketCap: number;
  globalMarketCap: number;
  globalMarketCapChange24h: number;
  solDominancePct: number;
  trackedUniverseMarketCap: number;
  gainers: RecapToken[];
  losers: RecapToken[];
  newPools: NewPool[];
  videoScript: ScriptSegment[];
  xThread: string[];
  /** How the script and thread were produced. */
  generator: string;
}

export interface RecapIndex {
  dates: string[];
  updatedAt: string;
}

// ── Charts ──
export interface Candle {
  /** "YYYY-MM-DD" for daily candles, UNIX seconds for intraday. */
  time: string | number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SeriesPoint {
  /** "YYYY-MM-DD" for daily points, UNIX seconds for intraday. */
  t: string | number;
  v: number;
}

export interface HoldingsHistoryPoint {
  m: string;
  value: number;
}

// ── Trending (all paid plans) ──

export interface TrendingCoinItem {
  id: string;
  name: string;
  symbol: string;
  marketCapRank: number;
  thumb: string;
  priceBtc: number;
  priceUsd: number | null;
  change24hPct: number | null;
  score: number; // 0 = hottest
}

export interface TrendingNftItem {
  id: string;
  name: string;
  symbol: string;
  thumb: string;
  floorPriceNative: number;
  floorChange24hPct: number;
  nativeCurrency: string;
}

export interface TrendingCategoryItem {
  id: number;
  name: string;
  slug: string;
  marketCapChangePct24h: number;
  marketCap: number;
  coinsCount: number;
}

export interface TrendingPayload {
  capturedAt: string;
  coins: TrendingCoinItem[];
  nfts: TrendingNftItem[];
  categories: TrendingCategoryItem[];
}

// ── Newly Listed Coins (Analyst+) ──

export interface NewlyListedCoin {
  id: string;
  symbol: string;
  name: string;
  activatedAt: string; // ISO string
}

export interface NewlyListedPayload {
  capturedAt: string;
  coins: NewlyListedCoin[];
}

// ── Global DeFi Stats ──

export interface GlobalDefiPayload {
  capturedAt: string;
  defiMarketCap: number;
  defiVolume24h: number;
  defiDominancePct: number;
  topCoinName: string;
  topCoinDominancePct: number;
  defiToEthRatio: number;
}

export interface FearGreedPoint {
  /** ISO date string "YYYY-MM-DD" */
  date: string;
  /** 0–100; above 50 = greed */
  value: number;
  /** Human label: "Extreme Fear" | "Fear" | "Neutral" | "Greed" | "Extreme Greed" */
  label: string;
}

export interface GlobalMarketCapPoint {
  /** ISO date string */
  date: string;
  /** Total crypto market cap in USD */
  marketCap: number;
  /** 24h volume in USD */
  volume: number;
}

export interface MarketIntelPayload {
  capturedAt: string;
  fearGreed: FearGreedPoint[];
  globalChart: GlobalMarketCapPoint[];
  currentFearGreed: FearGreedPoint | null;
}

// ── Top Movers (Pro) ──

export interface MoverToken {
  id: string;
  name: string;
  symbol: string;
  image: string;
  marketCapRank: number | null;
  priceUsd: number | null;
  volume24hUsd: number | null;
  changePct: number | null;
}

export interface TopMoversPayload {
  capturedAt: string;
  duration: string;
  gainers: MoverToken[];
  losers: MoverToken[];
}

// ── Crypto News (Pro) ──

export interface NewsArticle {
  title: string;
  url: string;
  author: string | null;
  description: string | null;
  thumb: string | null;
  source: string;
  publishedAt: string;
}

export interface NewsPayload {
  capturedAt: string;
  articles: NewsArticle[];
  total: number;
}
