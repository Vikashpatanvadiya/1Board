import { getPoolsMulti, MULTI_POOL_LIMIT } from "@/lib/coingecko/endpoints";
import type { CgPool } from "@/lib/coingecko/types";
/**
 * Radar snapshot builder.
 *
 * Samples the latest survival-tracked pools, computes a TokenVerdict for each,
 * and writes a RadarPayload snapshot used by the home screener.
 *
 * Run from the survival cron — no extra cron required.
 */
import { loadRegistry } from "@/lib/analytics/survival";
import {
  computeSurvivalScore,
  computeVerdict,
  computeRankScore,
  HEADLINES,
} from "@/lib/analytics/verdict";
import { COIN_SECTOR } from "@/lib/sector-mapping";
import type {
  RadarPayload,
  RadarRow,
  TokenVerdict,
} from "@/lib/types/terminal";
import type {
  ConcentrationScore,
  DeployerHistory,
  SurvivalScore,
} from "@/lib/types/terminal";

const UNKNOWN_CONCENTRATION: ConcentrationScore = {
  top10Pct: null,
  top50Pct: null,
  lpWalletPct: null,
  holderCount: null,
  risk: "unknown",
};

const UNKNOWN_DEPLOYER: DeployerHistory = {
  address: null,
  priorLaunches: 0,
  survivors: 0,
  deadWithin7d: 0,
  unverified: 0,
  trustRatio: null,
  status: "unknown",
  reason:
    "Deployer data not pre-computed for Radar. Click the token for full analysis.",
};

function finiteValue(raw: unknown): number | null {
  return raw != null && Number.isFinite(Number(raw)) ? Number(raw) : null;
}

function ageHours(createdAt: string): number {
  return Math.max(0, (Date.now() - Date.parse(createdAt)) / 3_600_000);
}

export async function buildRadarSnapshot(): Promise<RadarPayload> {
  const registry = await loadRegistry();
  const pools = Object.values(registry.pools);

  // Most recent 200 pools, sorted newest first for the live screener
  const sampled = pools
    .filter((p) => !p.retired)
    .sort((a, b) => {
      const matureA =
        Date.now() - Date.parse(a.createdAt) >= 86_400_000 ? 1 : 0;
      const matureB =
        Date.now() - Date.parse(b.createdAt) >= 86_400_000 ? 1 : 0;
      return (
        matureB - matureA || Date.parse(b.createdAt) - Date.parse(a.createdAt)
      );
    })
    .slice(0, 200);

  const current = new Map<string, CgPool>();
  for (let index = 0; index < sampled.length; index += MULTI_POOL_LIMIT) {
    const response = await getPoolsMulti(
      sampled
        .slice(index, index + MULTI_POOL_LIMIT)
        .map((pool) => pool.address),
      { staleOnError: false },
    );
    for (const pool of response.data)
      current.set(pool.attributes.address, pool);
  }
  const rows: RadarRow[] = sampled.map((pool) => {
    const fresh = current.get(pool.address)?.attributes;
    const rawReserve = fresh?.reserve_in_usd;
    const reserve =
      rawReserve != null && Number.isFinite(Number(rawReserve))
        ? Number(rawReserve)
        : null;
    const ageMin = Math.max(
      0,
      (Date.now() - Date.parse(pool.createdAt)) / 60_000,
    );
    const liquidityRetention =
      pool.initialReserveUsd > 0 && reserve !== null
        ? reserve / pool.initialReserveUsd
        : null;
    const ageFactor = Math.min(1, ageMin / (30 * 24 * 60));

    const survival: SurvivalScore = computeSurvivalScore({
      liquidityRetention,
      holderGrowthNorm: null,
      ageFactor,
      volumeRetention: null,
      ageMinutes: ageMin,
    });

    const verdict = computeVerdict({
      survival,
      concentration: UNKNOWN_CONCENTRATION,
      deployer: UNKNOWN_DEPLOYER,
    });

    const rankScore = computeRankScore({
      survival,
      concentration: UNKNOWN_CONCENTRATION,
      deployer: UNKNOWN_DEPLOYER,
    });

    return {
      poolAddress: pool.address,
      mint: pool.baseTokenAddress,
      coinId: null,
      name: pool.name,
      symbol: pool.symbol,
      logoUrl: null,
      priceUsd: finiteValue(fresh?.base_token_price_usd),
      change24h: finiteValue(fresh?.price_change_percentage?.h24),
      volume24hUsd: finiteValue(fresh?.volume_usd?.h24),
      liquidityUsd: reserve,
      liquidityRetention,
      top10Pct: null,
      sector: COIN_SECTOR[pool.baseTokenAddress] ?? null,
      survivalScore: survival.score,
      verdict,
      rankScore,
      ageHours: ageHours(pool.createdAt),
      createdAt: pool.createdAt,
      launchpad: pool.dex,
    };
  });

  // Sort by rankScore descending (nulls last)
  rows.sort((a, b) => {
    if (a.rankScore === null && b.rankScore === null) return 0;
    if (a.rankScore === null) return 1;
    if (b.rankScore === null) return -1;
    return b.rankScore - a.rankScore;
  });

  return { scoreVersion: 2, capturedAt: new Date().toISOString(), rows };
}
