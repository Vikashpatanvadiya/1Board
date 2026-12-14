/**
 * Holder concentration — CoinGecko top_holders (primary), Helius fallback.
 *
 * Verified response shapes (2026-12):
 *   top_holders: { data: { attributes: { holders: [{ rank, address, label, amount, percentage (string), value }] } } }
 *   holders_chart: { data: { attributes: { token_holders_list: [ISO-string, count][] } } }
 *
 * Hard rule: HELIUS_API_KEY and COINGECKO_API_KEY are server-only.
 */
import { getTopHolders, getHoldersChart } from "@/lib/coingecko/endpoints";
import { getLargestAccounts, getMintInfo } from "./helius";
import { isKnownAddress, labelFor } from "./known-addresses";
import type { ConcentrationScore } from "@/lib/types/terminal";
import { computeConcentrationRisk } from "@/lib/analytics/verdict";

export interface HolderRow {
  address: string;
  label: string | null;
  percentage: number;
  isKnown: boolean;
}

export interface HolderData {
  top10Pct: number | null;
  top50Pct: number | null;
  lpWalletPct: number | null;
  holderCount: number | null;
  holdersHistory: [number, number][] | null; // [timestamp_ms, count]
  topHolders: HolderRow[];
  source: "coingecko" | "helius" | "unavailable";
  capturedAt: string;
  errorReason?: string;
}

export async function getHolderData(mintAddress: string): Promise<HolderData> {
  const capturedAt = new Date().toISOString();

  // ── CoinGecko primary path ──
  try {
    const [holdersRaw, chartRaw] = await Promise.allSettled([
      getTopHolders(mintAddress),
      getHoldersChart(mintAddress),
    ]);

    // top_holders shape: { data: { attributes: { holders: [...] } } }
    const holdersAttrs = holdersRaw.status === "fulfilled"
      ? holdersRaw.value?.data?.attributes
      : null;
    const holders = holdersAttrs?.holders ?? [];

    if (holders.length > 0) {
      let top10Pct = 0;
      let top50Pct = 0;
      let lpPct = 0;
      const topHolders: HolderRow[] = [];

      holders.slice(0, 50).forEach((h, i) => {
        // percentage comes back as a string like "10.6207"
        const pct = typeof h.percentage === "string"
          ? parseFloat(h.percentage)
          : (h.percentage as number);
        const pctSafe = Number.isFinite(pct) ? pct : 0;

        const known = isKnownAddress(h.address);
        const label = h.label ?? labelFor(h.address);

        if (i < 10) top10Pct += pctSafe;
        top50Pct += pctSafe;
        if (known) lpPct += pctSafe;

        topHolders.push({
          address: h.address,
          label,
          percentage: pctSafe,
          isKnown: known,
        });
      });

      // holders_chart shape: { data: { attributes: { token_holders_list: [ISO-str, count][] } } }
      const chartAttrs = chartRaw.status === "fulfilled"
        ? chartRaw.value?.data?.attributes
        : null;

      // Real field: token_holders_list (NOT holders_history)
      const rawList = chartAttrs?.token_holders_list ?? null;

      // Convert ISO-string timestamps to ms for consistency
      const holdersHistory: [number, number][] | null = rawList
        ? rawList.map(([ts, count]) => [
            typeof ts === "string" ? Date.parse(ts) : ts,
            count,
          ] as [number, number])
        : null;

      const latestCount = holdersHistory?.[holdersHistory.length - 1]?.[1] ?? null;

      return {
        top10Pct: top10Pct / 100,
        top50Pct: top50Pct / 100,
        lpWalletPct: lpPct > 0 ? lpPct / 100 : null,
        holderCount: latestCount,
        holdersHistory,
        topHolders,
        source: "coingecko",
        capturedAt,
      };
    }
  } catch (err) {
    // Fall through to Helius with the error captured
    const reason = err instanceof Error ? err.message : String(err);
    return heliusFallback(mintAddress, capturedAt, reason);
  }

  // CoinGecko returned empty holders array — try Helius
  return heliusFallback(mintAddress, capturedAt, "CoinGecko returned empty holders array");
}

async function heliusFallback(
  mintAddress: string,
  capturedAt: string,
  cgReason: string
): Promise<HolderData> {
  try {
    const accounts = await getLargestAccounts(mintAddress);
    if (accounts.length === 0) {
      return unavailable(capturedAt, `CoinGecko: ${cgReason}; Helius: returned 0 accounts`);
    }

    const mintInfo = await getMintInfo(mintAddress);
    const totalSupply = mintInfo
      ? parseFloat(mintInfo.supply) / Math.pow(10, mintInfo.decimals)
      : null;

    let top10Pct = 0;
    let lpPct = 0;
    const topHolders: HolderRow[] = [];

    for (const acc of accounts.slice(0, 20)) {
      const pct = totalSupply && totalSupply > 0 ? (acc.uiAmount / totalSupply) * 100 : 0;
      const known = isKnownAddress(acc.owner);
      if (known) lpPct += pct;
      topHolders.push({
        address: acc.owner,
        label: labelFor(acc.owner),
        percentage: pct,
        isKnown: known,
      });
    }
    for (const h of topHolders.slice(0, 10)) top10Pct += h.percentage;

    return {
      top10Pct: top10Pct / 100,
      top50Pct: null,
      lpWalletPct: lpPct > 0 ? lpPct / 100 : null,
      holderCount: null,
      holdersHistory: null,
      topHolders,
      source: "helius",
      capturedAt,
    };
  } catch (err) {
    const heliusReason = err instanceof Error ? err.message : String(err);
    return unavailable(capturedAt, `CoinGecko: ${cgReason}; Helius: ${heliusReason}`);
  }
}

function unavailable(capturedAt: string, errorReason: string): HolderData {
  return {
    top10Pct: null,
    top50Pct: null,
    lpWalletPct: null,
    holderCount: null,
    holdersHistory: null,
    topHolders: [],
    source: "unavailable",
    capturedAt,
    errorReason,
  };
}

export function toConcentrationScore(h: HolderData): ConcentrationScore {
  return {
    top10Pct: h.top10Pct,
    top50Pct: h.top50Pct,
    lpWalletPct: h.lpWalletPct,
    holderCount: h.holderCount,
    risk: computeConcentrationRisk(h.top10Pct),
  };
}
