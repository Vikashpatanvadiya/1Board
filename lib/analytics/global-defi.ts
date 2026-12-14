/**
 * Global DeFi market stats — /global/decentralized_finance_defi.
 *
 * Returns the top-100 DeFi aggregate: total market cap, 24h volume, DeFi
 * dominance vs total crypto, and which single protocol dominates DeFi.
 *
 * Data source: CoinGecko API — https://www.coingecko.com/en/api
 */
import { getGlobalDefi } from "@/lib/coingecko/endpoints";
import type { GlobalDefiPayload } from "@/lib/types";

function parseNum(s: string | undefined): number {
  const n = parseFloat((s ?? "0").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

export async function computeGlobalDefi(): Promise<GlobalDefiPayload> {
  const raw = await getGlobalDefi();
  const d = raw.data;

  return {
    capturedAt: new Date().toISOString(),
    defiMarketCap: parseNum(d.defi_market_cap),
    defiVolume24h: parseNum(d.trading_volume_24h),
    defiDominancePct: parseNum(d.defi_dominance),
    topCoinName: d.top_coin_name ?? "",
    topCoinDominancePct: d.top_coin_defi_dominance ?? 0,
    defiToEthRatio: parseNum(d.defi_to_eth_ratio),
  };
}
