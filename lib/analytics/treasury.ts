/**
 * Treasury risk tracker.
 *
 * Public companies holding SOL, BTC and ETH, with cost basis against market
 * value and a risk read on top.
 *
 * ## What the risk score measures
 *
 * The hackathon brief suggests comparing a company's valuation with what it
 * holds, which needs equity market caps from a source CoinGecko does not
 * provide. Rather than mix in a second data provider — or invent the number —
 * the score here uses only what CoinGecko reports, and asks a sharper question:
 *
 *   break-even price = cost basis / units held
 *   drawdown buffer  = (spot - break-even) / spot
 *
 * That is how far the asset can fall before the position goes underwater, or how
 * far it has already fallen past that point. Companies whose
 * `total_entry_value_usd` is 0 have no cost basis on file; they are reported as
 * unknown and excluded from P&L aggregates rather than assumed to be at zero.
 *
 * Data source: CoinGecko API — https://www.coingecko.com/en/api
 */
import { getMarketsByIds, getPublicTreasury } from "@/lib/coingecko/endpoints";
import type { CgTreasuryCompany } from "@/lib/coingecko/types";
import { readSnapshot, writeSnapshot } from "@/lib/store";
import type {
  Entity,
  Holding,
  TreasuryCoinTotals,
  TreasuryPayload,
} from "@/lib/types";

const COINS = [
  { coinId: "solana" as const, ticker: "SOL" },
  { coinId: "bitcoin" as const, ticker: "BTC" },
  { coinId: "ethereum" as const, ticker: "ETH" },
];

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function holdingFrom(
  company: CgTreasuryCompany,
  coinId: string,
  ticker: string,
  price: number
): Holding {
  const amount = company.total_holdings;
  const value = amount * price;
  // 0 is CoinGecko's "not on file", not a genuine zero-cost position.
  const costBasis =
    company.total_entry_value_usd > 0 ? company.total_entry_value_usd : null;
  const breakEvenPrice = costBasis !== null && amount > 0 ? costBasis / amount : null;

  return {
    coin: ticker,
    coinId,
    amount,
    price,
    value,
    costBasis,
    breakEvenPrice,
    pnl: costBasis === null ? null : value - costBasis,
    pnlPct: costBasis === null ? null : ((value - costBasis) / costBasis) * 100,
    supplyPct: company.percentage_of_total_supply,
  };
}

export async function computeTreasury(): Promise<TreasuryPayload> {
  const prices = await getMarketsByIds(COINS.map((c) => c.coinId));
  const priceOf = new Map(prices.map((p) => [p.id, p.current_price]));

  const coinTotals: TreasuryCoinTotals[] = [];
  const byEntity = new Map<string, Entity>();

  for (const { coinId, ticker } of COINS) {
    const treasury = await getPublicTreasury(coinId);
    const price = priceOf.get(coinId);
    if (price == null || !Number.isFinite(price) || price <= 0) throw new Error(`Missing current CoinGecko price for ${coinId}`);

    coinTotals.push({
      coinId,
      coin: ticker,
      price,
      totalHoldings: treasury.total_holdings,
      totalValueUsd: treasury.total_holdings * price,
      marketCapDominance: treasury.market_cap_dominance,
      companyCount: treasury.companies.length,
    });

    for (const company of treasury.companies) {
      // Some filings report a cost basis against a position that has since been
      // fully sold. A 0-unit holding has no break-even and no meaningful P&L,
      // so it is skipped rather than rendered as -100%.
      if (company.total_holdings <= 0) continue;

      const id = slug(company.name);
      const holding = holdingFrom(company, coinId, ticker, price);

      const existing = byEntity.get(id);
      if (existing) {
        existing.holdings.push(holding);
        continue;
      }

      byEntity.set(id, {
        id,
        name: company.name,
        ticker: company.symbol,
        country: company.country,
        type: "public_company",
        holdings: [holding],
        // Filled in below, once every coin has been folded in.
        totalValue: 0,
        totalCostBasis: null,
        unrealizedPnl: null,
        pnlPct: null,
        primaryCoin: ticker,
        costBasisUnknown: true,
      });
    }
  }

  const entities = Array.from(byEntity.values()).map((entity) => {
    const totalValue = entity.holdings.reduce((a, h) => a + h.value, 0);
    const withBasis = entity.holdings.filter((h) => h.costBasis !== null);

    // Only aggregate P&L over holdings that actually have a cost basis, and say
    // so when some are missing.
    const totalCostBasis = withBasis.length
      ? withBasis.reduce((a, h) => a + (h.costBasis ?? 0), 0)
      : null;
    const valueWithBasis = withBasis.reduce((a, h) => a + h.value, 0);
    const unrealizedPnl =
      totalCostBasis === null ? null : valueWithBasis - totalCostBasis;

    const primary = entity.holdings
      .slice()
      .sort((a, b) => b.value - a.value)[0];

    return {
      ...entity,
      holdings: entity.holdings.sort((a, b) => b.value - a.value),
      totalValue,
      totalCostBasis,
      unrealizedPnl,
      pnlPct:
        totalCostBasis && totalCostBasis > 0
          ? ((valueWithBasis - totalCostBasis) / totalCostBasis) * 100
          : null,
      primaryCoin: primary?.coin ?? "SOL",
      costBasisUnknown: withBasis.length === 0,
    };
  });

  // SOL holders first — this is a Solana dashboard — then by size.
  entities.sort((a, b) => {
    const aSol = a.holdings.some((h) => h.coinId === "solana") ? 1 : 0;
    const bSol = b.holdings.some((h) => h.coinId === "solana") ? 1 : 0;
    if (aSol !== bSol) return bSol - aSol;
    return b.totalValue - a.totalValue;
  });

  return {
    meta: {
      capturedAt: new Date().toISOString(),
      coins: coinTotals,
      entityCount: entities.length,
      withCostBasis: entities.filter((e) => !e.costBasisUnknown).length,
      methodology:
        "Holdings, cost basis and supply share come from CoinGecko's public " +
        "treasury endpoints for SOL, BTC and ETH. Risk is expressed as a " +
        "break-even price (cost basis / units) and the drawdown buffer to it, " +
        "valued as reported units × current CoinGecko spot price. Holdings are filings, not live balances. " +
        "Companies reporting no entry value are marked unknown and left out of " +
        "P&L totals.",
    },
    entities,
  };
}

export async function runTreasuryCollector(): Promise<{
  entities: number;
  withCostBasis: number;
}> {
  const payload = await computeTreasury();
  await writeSnapshot("treasury", payload);
  return {
    entities: payload.meta.entityCount,
    withCostBasis: payload.meta.withCostBasis,
  };
}

export async function readTreasury(): Promise<TreasuryPayload | null> {
  return readSnapshot<TreasuryPayload>("treasury");
}
