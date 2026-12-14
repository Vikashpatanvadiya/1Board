/** Raw CoinGecko response shapes (only the fields this app reads). */

// ── /coins/markets ──
export interface CgMarket {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number | null;
  market_cap: number | null;
  market_cap_rank: number | null;
  fully_diluted_valuation: number | null;
  total_volume: number | null;
  price_change_percentage_24h: number | null;
  market_cap_change_percentage_24h: number | null;
  price_change_percentage_1h_in_currency?: number | null;
  price_change_percentage_24h_in_currency?: number | null;
  price_change_percentage_7d_in_currency?: number | null;
  price_change_percentage_14d_in_currency?: number | null;
  price_change_percentage_30d_in_currency?: number | null;
  sparkline_in_7d?: { price: number[] };
  last_updated: string;
}

// ── /global ──
export interface CgGlobal {
  data: {
    active_cryptocurrencies: number;
    markets: number;
    total_market_cap: Record<string, number>;
    total_volume: Record<string, number>;
    market_cap_percentage: Record<string, number>;
    market_cap_change_percentage_24h_usd: number;
    updated_at: number;
  };
}

// ── /coins/categories ──
export interface CgCategory {
  id: string;
  name: string;
  market_cap: number | null;
  market_cap_change_24h: number | null;
  volume_24h: number | null;
  updated_at: string;
}

// ── /companies/public_treasury/{coin} ──
export interface CgTreasuryCompany {
  name: string;
  symbol: string;
  country: string;
  total_holdings: number;
  /** Aggregate USD paid. 0 means CoinGecko has no cost basis on file. */
  total_entry_value_usd: number;
  total_current_value_usd: number;
  percentage_of_total_supply: number;
}

export interface CgTreasury {
  total_holdings: number;
  total_value_usd: number;
  market_cap_dominance: number;
  companies: CgTreasuryCompany[];
}

// ── /onchain/… (GeckoTerminal-powered) ──
export interface CgPoolAttributes {
  address: string;
  name: string;
  pool_created_at: string;
  base_token_price_usd: string | null;
  quote_token_price_usd: string | null;
  reserve_in_usd: string | null;
  fdv_usd: string | null;
  market_cap_usd: string | null;
  volume_usd: Partial<Record<"m5" | "m15" | "m30" | "h1" | "h6" | "h24", string>>;
  price_change_percentage: Partial<
    Record<"m5" | "m15" | "m30" | "h1" | "h6" | "h24", string>
  >;
  transactions: Partial<
    Record<
      "m5" | "m15" | "m30" | "h1" | "h6" | "h24",
      { buys: number; sells: number; buyers: number | null; sellers: number | null }
    >
  >;
}

export interface CgPool {
  id: string;
  type: string;
  attributes: CgPoolAttributes;
  relationships?: {
    base_token?: { data: { id: string; type: string } };
    quote_token?: { data: { id: string; type: string } };
    dex?: { data: { id: string; type: string } };
  };
}

export interface CgPoolList {
  data: CgPool[];
}

export interface CgDexList {
  data: { id: string; type: string; attributes: { name: string } }[];
}

// ── /coins/{id} (full metadata) ──
export interface CgCoinTicker {
  base: string;
  target: string;
  market: { name: string; identifier: string; has_trading_incentive: boolean };
  last: number;
  volume: number;
  bid_ask_spread_percentage: number | null;
  cost_to_move_up_usd: number | null;
  cost_to_move_down_usd: number | null;
  trust_score: string | null;
  trade_url: string | null;
  is_anomaly: boolean;
  is_stale: boolean;
}

export interface CgCoinInsight {
  title: string;
  description: string;
  related_coin_ids: string[];
  posted_at: string;
}

export interface CgCoinDetail {
  id: string;
  symbol: string;
  name: string;
  web_slug: string;
  image: { thumb: string; small: string; large: string };
  market_cap_rank: number | null;
  description: { en: string };
  links: {
    homepage: string[];
    whitepaper: string | null;
    blockchain_site: string[];
    official_forum_url: string[];
    chat_url: string[];
    twitter_screen_name: string | null;
    telegram_channel_identifier: string | null;
    subreddit_url: string | null;
    repos_url?: { github?: string[] };
  };
  categories: string[];
  /** Contract addresses keyed by platform id, e.g. { "ethereum": "0x..." } */
  platforms: Record<string, string>;
  sentiment_votes_up_percentage: number | null;
  sentiment_votes_down_percentage: number | null;
  watchlist_portfolio_users: number | null;
  tickers: CgCoinTicker[];
  market_data: {
    current_price: Record<string, number>;
    ath: Record<string, number>;
    ath_change_percentage: Record<string, number>;
    ath_date: Record<string, string>;
    atl: Record<string, number>;
    atl_change_percentage: Record<string, number>;
    market_cap: Record<string, number>;
    fully_diluted_valuation: Record<string, number>;
    outstanding_token_value_usd: number | null;
    total_volume: Record<string, number>;
    high_24h: Record<string, number>;
    low_24h: Record<string, number>;
    price_change_percentage_24h: number | null;
    price_change_percentage_7d: number | null;
    price_change_percentage_30d: number | null;
    circulating_supply: number | null;
    total_supply: number | null;
    max_supply: number | null;
  };
  last_updated: string;
}

/** [timestamp(s), open, high, low, close, volumeUsd] */
export type CgOhlcvRow = [number, number, number, number, number, number];

export interface CgPoolOhlcv {
  data: { attributes: { ohlcv_list: CgOhlcvRow[] } };
  meta?: {
    base?: { name: string; symbol: string; address: string };
    quote?: { name: string; symbol: string; address: string };
  };
}

/** [timestamp(ms), open, high, low, close] */
export type CgCoinOhlcRow = [number, number, number, number, number];

export interface CgMarketChart {
  prices: [number, number][];
  market_caps: [number, number][];
  total_volumes: [number, number][];
}

// ── /global/fear_and_greed_chart (Analyst+) ──
// Response: { fear_and_greed: [timestamp_ms, value, label][] }
export interface CgFearGreedChart {
  fear_and_greed: [number, number, string][];
}

// ── /global/market_cap_chart (Analyst+) ──
// Response: { market_cap_chart: { market_cap: [ts_ms, usd][], volume: [ts_ms, usd][] } }
export interface CgGlobalMarketCapChart {
  market_cap_chart: {
    market_cap: [number, number][];
    volume: [number, number][];
  };
}

// ── /coins/top_gainers_losers (Analyst+) ──
export interface CgGainerLoser {
  id: string;
  symbol: string;
  name: string;
  image: string;
  market_cap_rank: number | null;
  usd: number | null;
  usd_24h_vol: number | null;
  usd_1y_change: number | null;
}

export interface CgTopMovers {
  top_gainers: CgGainerLoser[];
  top_losers: CgGainerLoser[];
}

// ── /news (Analyst+) ──
// Response: a plain array (not wrapped in { data: [] })
export interface CgNewsArticle {
  title: string;
  url: string;
  author: string | null;
  description?: string | null;
  image: string | null;
  source_name: string;
  posted_at: string; // ISO string, e.g. "2026-12-09T10:50:36Z"
  type?: string;
  related_coin_ids?: string[];
}

// The endpoint returns CgNewsArticle[] directly (not a wrapper object)
export type CgNewsList = CgNewsArticle[];
export interface CgTrendingCoin {
  item: {
    id: string;
    coin_id: number;
    name: string;
    symbol: string;
    market_cap_rank: number;
    thumb: string;
    large: string;
    slug: string;
    price_btc: number;
    score: number;
    data: {
      price: number | string;
      price_change_percentage_24h?: { usd?: number };
      market_cap?: string;
      total_volume?: string;
      sparkline?: string; // SVG url
    };
  };
}

export interface CgTrendingNft {
  id: string;
  name: string;
  symbol: string;
  thumb: string;
  nft_contract_id: number;
  native_currency_symbol: string;
  floor_price_in_native_currency: number;
  floor_price_24h_percentage_change: number;
  data: {
    floor_price: string;
    floor_price_in_usd_24h_percentage_change: string;
    h24_volume: string;
    h24_average_sale_price: string;
  };
}

export interface CgTrendingCategory {
  id: number;
  name: string;
  market_cap_1h_change: number;
  slug: string;
  coins_count: number;
  data: {
    market_cap: number;
    market_cap_btc: number;
    total_volume: number;
    total_volume_btc: number;
    market_cap_change_percentage_24h: { usd: number };
    sparkline: string; // SVG url
  };
}

export interface CgTrending {
  coins: CgTrendingCoin[];
  nfts: CgTrendingNft[];
  categories: CgTrendingCategory[];
}

// ── /coins/list/new (Analyst+) ──
export interface CgNewCoin {
  id: string;
  symbol: string;
  name: string;
  activated_at: number; // UNIX timestamp
}

// ── /global/decentralized_finance_defi ──
export interface CgGlobalDefi {
  data: {
    defi_market_cap: string;
    eth_market_cap: string;
    defi_to_eth_ratio: string;
    trading_volume_24h: string;
    defi_dominance: string;
    top_coin_name: string;
    top_coin_defi_dominance: number;
  };
}
