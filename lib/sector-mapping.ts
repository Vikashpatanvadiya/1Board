/**
 * Solana sector definitions.
 *
 * CoinGecko's own `solana-ecosystem` category is too blunt for narrative
 * analysis: its top entries are USDT, USDC, chainlink and wrapped BTC, so a
 * naive "sector share" chart built on it mostly measures stablecoin supply.
 *
 * So sectors here are an explicit editorial inclusion list of Solana-native
 * tokens, keyed by CoinGecko coin id. Anything not listed is left out rather
 * than bucketed into "Other", and the collector reports ids it could not find
 * (see `unmatchedIds` in the narratives payload) so the list can be corrected
 * instead of quietly drifting.
 *
 * Deliberately excluded: stablecoins, tokenised money-market funds, bridged or
 * wrapped majors (wBTC, cbBTC, PAXG…), and multi-chain assets that merely trade
 * on Solana (LINK, AAVE, INJ, STRK, CAKE).
 */
export const SECTORS = [
  "AI",
  "DeFi",
  "Gaming",
  "DePIN",
  "Meme",
  "LST",
  "RWA",
  "Infrastructure",
] as const;

export type Sector = (typeof SECTORS)[number];

export const SECTOR_COLORS: Record<string, string> = {
  AI: "#8B5CF6",
  DeFi: "#3B82F6",
  Gaming: "#EC4899",
  DePIN: "#F97316",
  Meme: "#22C55E",
  LST: "#D4A843",
  RWA: "#06B6D4",
  Infrastructure: "#6366F1",
};

export const SECTOR_DESCRIPTIONS: Record<Sector, string> = {
  AI: "Compute marketplaces, inference networks and agent frameworks.",
  DeFi: "DEXes, perps, lending and liquidity infrastructure.",
  Gaming: "Games and game-economy tokens.",
  DePIN: "Physical infrastructure networks — wireless, mapping, positioning.",
  Meme: "Community and meme tokens.",
  LST: "Liquid staking tokens representing staked SOL.",
  RWA: "Tokenised stocks, credit and commodities issued on Solana.",
  Infrastructure: "Oracles, bridges, block engines and developer tooling.",
};

/** CoinGecko coin ids per sector. */
export const SECTOR_COINS: Record<Sector, string[]> = {
  AI: [
    "render-token",
    "grass",
    "nosana",
    "io",
    "ai16z",
    "swarms",
    "griffain",
    "shoggoth",
  ],
  DeFi: [
    "jupiter-exchange-solana",
    "raydium",
    "kamino",
    "meteora",
    "orca",
    "drift-protocol",
    "debridge",
    "solend",
    "lifinity",
    "marinade",
    "sanctum-2",
    "pump-fun",
  ],
  Gaming: [
    "star-atlas",
    "aurory",
    "genopets",
    "nyan",
    "stepn",
  ],
  DePIN: [
    "helium",
    "geodnet",
    "hivemapper",
    "doublezero",
    "natix-network",
    "dimo",
    "genesysgo-shadow",
  ],
  Meme: [
    "bonk",
    "dogwifcoin",
    "pudgy-penguins",
    "official-trump",
    "useless-3",
    "non-playable-coin",
    "popcat",
    "book-of-meme",
    "cat-in-a-dogs-world",
    "fartcoin",
    "peanut-the-squirrel",
    "yzy",
    "goatseus-maximus",
  ],
  LST: [
    "jito-staked-sol",
    "binance-staked-sol",
    "drift-staked-sol",
    "jupiter-staked-sol",
    "msol",
    "socean-staked-sol",
    "phantom-staked-sol",
    "the-vault-staked-sol",
    "jpool",
    "dfdv-staked-sol",
  ],
  RWA: [
    "nvidia-xstock",
    "circle-xstock",
    "sp500-xstock",
    "nasdaq-xstock",
    "tesla-xstock",
    "microstrategy-xstock",
    "alphabet-xstock",
    "spacex-xstocks",
    "collector-crypt",
    "parcl",
  ],
  Infrastructure: [
    "pyth-network",
    "jito-governance-token",
    "wormhole",
    "tensor",
    "switchboard-2",
    "metaplex",
    "backpack",
    "soon-2",
    "zebec-network",
  ],
};

/** Reverse index: coin id → sector. */
export const COIN_SECTOR: Record<string, Sector> = Object.fromEntries(
  (Object.entries(SECTOR_COINS) as [Sector, string[]][]).flatMap(
    ([sector, ids]) => ids.map((id) => [id, sector] as const)
  )
) as Record<string, Sector>;

/** Every curated coin id, deduplicated. */
export const ALL_SECTOR_COINS: string[] = Array.from(
  new Set(Object.values(SECTOR_COINS).flat())
);

/**
 * Fetched alongside the sectors but deliberately not part of any of them.
 *
 * SOL is the denominator of the whole dashboard, not a sector constituent —
 * putting it in a sector would have it dominate that sector's share, and
 * leaving it out of the request entirely means the recap has no SOL price.
 */
export const REFERENCE_COINS: string[] = ["solana"];

/** Everything to request in one /coins/markets call. */
export const ALL_TRACKED_COINS: string[] = Array.from(
  new Set([...ALL_SECTOR_COINS, ...REFERENCE_COINS])
);
