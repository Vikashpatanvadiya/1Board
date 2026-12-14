import { selectBestScreenedPool, type PoolCapacityReading } from "./exit-reality";

export interface StressScenario {
  reserveDropPct: number;
  volumeDropPct: number;
  excludedDex: string | null;
}

export function simulateLiquidityStress(pools: PoolCapacityReading[], amountUsd: number, scenario: StressScenario) {
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) throw new RangeError("Position must be positive.");
  for (const drop of [scenario.reserveDropPct, scenario.volumeDropPct]) {
    if (!Number.isFinite(drop) || drop < 0 || drop > 100) throw new RangeError("Drops must be between 0 and 100.");
  }
  const unique = Array.from(new Map(pools.map(pool => [pool.address, pool])).values());
  const known = unique.filter(pool => Number.isFinite(pool.reserveUsd) && pool.reserveUsd >= 0 && pool.volume24hUsd != null && Number.isFinite(pool.volume24hUsd) && pool.volume24hUsd >= 0);
  const baseline = selectBestScreenedPool(known);
  const available = known.filter(pool => scenario.excludedDex === null || pool.dex !== scenario.excludedDex);
  const stressed = available.map(pool => ({ ...pool, reserveUsd: pool.reserveUsd * (1 - scenario.reserveDropPct / 100), volume24hUsd: pool.volume24hUsd! * (1 - scenario.volumeDropPct / 100) }));
  const best = selectBestScreenedPool(stressed);
  const capacity = best?.screenedCapacityUsd ?? 0;
  return {
    baseline, best,
    capacityUsd: capacity,
    passes: best !== null && capacity >= amountUsd,
    passingPools: stressed.filter(pool => Math.min(pool.reserveUsd * 0.02, pool.volume24hUsd! * 0.25) >= amountUsd).length,
    observedPools: unique.length,
    knownPools: known.length,
    unknownPools: unique.length - known.length,
    excludedPools: known.length - available.length,
    capacityLossPct: baseline ? (1 - capacity / baseline.screenedCapacityUsd) * 100 : null,
    // Independent breakpoints for the baseline venue, holding the other input fixed.
    reserveDropLimitPct: baseline && baseline.screenedCapacityUsd >= amountUsd ? Math.max(0, 100 * (1 - amountUsd / (baseline.reserveUsd * 0.02))) : null,
    volumeDropLimitPct: baseline && baseline.screenedCapacityUsd >= amountUsd ? Math.max(0, 100 * (1 - amountUsd / (baseline.volume24hUsd * 0.25))) : null,
  };
}
