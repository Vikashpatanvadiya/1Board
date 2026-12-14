/**
 * Deterministic sector inference for tokens not in the curated sector-mapping list.
 *
 * Rules are applied in priority order and are intentionally conservative —
 * "Stablecoin" and "Wrapped" are signal-killing classifications and must
 * only fire on hard evidence, not guesses.
 *
 * This supplements (not replaces) COIN_SECTOR from sector-mapping.ts.
 * COIN_SECTOR wins if the token is in the curated list.
 */

/** CoinGecko coin ids for known stablecoins */
const STABLECOIN_IDS = new Set([
  "usd-coin",           // USDC
  "tether",             // USDT
  "dai",                // DAI
  "paypal-usd",         // PYUSD
  "first-digital-usd",  // FDUSD
  "usds",               // USDS (MakerDAO)
  "trueusd",            // TUSD
  "usdp",               // USDP
  "frax",               // FRAX
  "usdd",               // USDD
  "eurc",               // EURC
  "euro-coin",          // EURC (CoinGecko slug variant)
]);

/** Symbols that are definitively stablecoins */
const STABLECOIN_SYMBOLS = new Set([
  "USDC", "USDT", "PYUSD", "FDUSD", "DAI", "TUSD", "USDP", "FRAX", "USDD",
  "EURC", "USDS", "GUSD", "BUSD", "USDJ", "CUSD", "XUSD",
]);

/** CoinGecko coin ids for known wrapped / bridged assets */
const WRAPPED_IDS = new Set([
  "wrapped-solana",     // wSOL
  "wrapped-bitcoin",    // wBTC
  "wrapped-ethereum",   // wETH
  "wrapped-bnb",
  "wrapped-usdc",
  "bridged-usdc-stargate",
]);

/** Symbols that are definitively wrapped */
const WRAPPED_SYMBOLS = new Set([
  "WSOL", "WBTC", "WETH", "WBNB",
]);

/** CoinGecko categories that map to our extended sector set */
const CATEGORY_SECTOR: Record<string, string> = {
  "stablecoins":              "Stablecoin",
  "usd-stablecoin":           "Stablecoin",
  "algorithmic-stablecoin":   "Stablecoin",
  "wrapped-tokens":           "Wrapped",
  "bridged-tokens":           "Wrapped",
  "liquid-staking-tokens":    "LST",
  "liquid-staking":           "LST",
  "decentralized-exchange":   "DeFi",
  "dex":                      "DeFi",
  "lending-borrowing":        "DeFi",
  "yield-aggregator":         "DeFi",
  "perpetuals":               "DeFi",
  "meme-token":               "Meme",
  "memes":                    "Meme",
  "gaming":                   "Gaming",
  "play-to-earn":             "Gaming",
  "nft":                      "Gaming",
  "depin":                    "DePIN",
  "decentralized-physical-infrastructure-networks-depin": "DePIN",
  "ai-big-data":              "AI",
  "artificial-intelligence":  "AI",
  "real-world-assets":        "RWA",
  "tokenized-gold":           "RWA",
  "oracle":                   "Infrastructure",
  "bridge":                   "Infrastructure",
};

export type InferredSector =
  | "Stablecoin"
  | "Wrapped"
  | "LST"
  | "DeFi"
  | "Meme"
  | "Gaming"
  | "DePIN"
  | "AI"
  | "RWA"
  | "Infrastructure"
  | null;

/**
 * Infer a display sector for a token.
 * Returns null when no rule fires — do not guess.
 *
 * @param coinId   CoinGecko coin id (e.g. "usd-coin")
 * @param symbol   Token symbol uppercase (e.g. "USDC")
 * @param name     Full name (e.g. "USD Coin")
 * @param priceUsd Current price in USD
 * @param categories CoinGecko categories array
 * @param curatedSector Already-resolved sector from COIN_SECTOR (wins if set)
 */
export function inferSector(opts: {
  coinId: string | null;
  symbol: string | null;
  name: string | null;
  priceUsd: number | null;
  categories: string[];
  curatedSector: string | null;
}): string | null {
  const { coinId, symbol, name, priceUsd, categories, curatedSector } = opts;

  // Curated editorial list always wins
  if (curatedSector) return curatedSector;

  const symUpper = symbol?.toUpperCase() ?? "";
  const nameLower = name?.toLowerCase() ?? "";
  const coinIdLower = coinId?.toLowerCase() ?? "";

  // 1. Stablecoin — coinId match (highest confidence)
  if (coinIdLower && STABLECOIN_IDS.has(coinIdLower)) return "Stablecoin";

  // 2. Stablecoin — symbol match
  if (STABLECOIN_SYMBOLS.has(symUpper)) return "Stablecoin";

  // 3. Stablecoin — price pegged within ±2% of $1 AND name contains "usd"/"dollar"/"stable"
  if (
    priceUsd !== null &&
    Math.abs(priceUsd - 1) <= 0.02 &&
    (nameLower.includes("usd") || nameLower.includes("dollar") || nameLower.includes("stable") || symUpper.includes("USD"))
  ) {
    return "Stablecoin";
  }

  // 4. Wrapped — coinId match
  if (coinIdLower && WRAPPED_IDS.has(coinIdLower)) return "Wrapped";

  // 5. Wrapped — symbol starts with "W" and rest is a known major
  if (WRAPPED_SYMBOLS.has(symUpper)) return "Wrapped";

  // 6. Category-based inference (CoinGecko categories array)
  for (const cat of categories) {
    const catNorm = cat.toLowerCase().replace(/\s+/g, "-").replace(/[()]/g, "");
    const mapped = CATEGORY_SECTOR[catNorm];
    if (mapped) return mapped;
  }

  // 7. Name heuristics — last resort, only high-confidence patterns
  if (nameLower.includes("wrapped")) return "Wrapped";
  if (nameLower.includes("staked sol") || nameLower.includes("liquid sol")) return "LST";

  return null;
}
