/** Definitions describe the measurements this product actually uses. */
export const GLOSSARY = {
  liquidity: {
    label: "Liquidity",
    definition:
      "The reported dollar value of assets held in a trading pool. It helps describe market depth, but does not guarantee you can sell a position at the displayed price.",
  },
  volume: {
    label: "Trading volume",
    definition:
      "The reported value traded over a period, usually 24 hours. High volume does not prove organic demand or guarantee your order can execute.",
  },
  capacity: {
    label: "Screened capacity",
    definition:
      "A conservative screen: the smaller of 2% of a pool’s reserves and 25% of its daily volume. It is a research estimate, not a trade quote or measured slippage.",
  },
  marketCap: {
    label: "Market cap",
    definition:
      "Price multiplied by circulating token supply. It measures the market’s implied valuation, not how much money is available to trade.",
  },
  mint: {
    label: "Mint address",
    definition:
      "A token’s unique identifier on Solana. Names can be duplicated; use the full address from a source you trust to identify a specific token.",
  },
  pool: {
    label: "Trading pool",
    definition:
      "Assets held together on a decentralized exchange so people can swap between them. One token can trade in many pools, each with different liquidity and activity.",
  },
  retention: {
    label: "Liquidity retention",
    definition:
      "Current pool reserves divided by reserves at the first observation. Above 100% means more reported reserves than at the start. Price changes can also affect this ratio.",
  },
  survival: {
    label: "Pool survival",
    definition:
      "Whether an observed pool still meets this study’s reserve threshold at an age checkpoint. It is historical evidence from a sample, not a prediction that a token will succeed.",
  },
  longTail: {
    label: "Long-tail markets",
    definition:
      "Smaller or less widely followed assets. Control’s starter Discovery screen selects Solana tokens with market caps from $1m to $100m and at least $100k in daily volume.",
  },
  concentration: {
    label: "Holder concentration",
    definition:
      "The share of token supply held by the largest wallets. Wallet ownership and exchange addresses can complicate interpretation. Unknown data does not mean low concentration.",
  },
  cohort: {
    label: "Cohort",
    definition:
      "A group of pools followed from their first observation through the same age checkpoints. These sampled observations do not represent every Solana pool.",
  },
  fdv: {
    label: "Fully diluted valuation",
    definition:
      "Price multiplied by the reported total or maximum token supply. It can differ substantially from circulating market cap when tokens have not entered circulation.",
  },
  slippage: {
    label: "Slippage",
    definition:
      "The difference between the price you expect and the price your trade actually receives. Control’s capacity screen does not model an execution route or measure slippage.",
  },
  costBasis: {
    label: "Cost basis",
    definition:
      "The reported amount paid for a holding. If no cost basis is available, Control leaves profit and loss unknown rather than assuming the holding was free.",
  },
  stale: {
    label: "Delayed data",
    definition:
      "A recent refresh failed or the source is older than expected. The last successful reading stays visible with its original timestamp. It is not a current trade quote.",
  },
} as const;
export type GlossaryKey = keyof typeof GLOSSARY;
export function glossaryForLabel(label: string): GlossaryKey | undefined {
  const text = label.toLowerCase();
  if (text.includes("capacity")) return "capacity";
  if (text.includes("retention")) return "retention";
  if (text.includes("market cap")) return "marketCap";
  if (text.includes("liquidity") || text.includes("reserves"))
    return "liquidity";
  if (
    text.includes("traded") ||
    text.includes("volume") ||
    text.includes("turnover")
  )
    return "volume";
  if (text.includes("top 10") || text.includes("concentration"))
    return "concentration";
  if (text.includes("cohort") || text.includes("tracked")) return "cohort";
  if (text.includes("alive") || text.includes("surviv")) return "survival";
  return undefined;
}
