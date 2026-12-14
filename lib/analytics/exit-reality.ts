/** A transparent capacity screen, not a quote or slippage prediction. */
export type ExitCondition = "unavailable" | "no_trading" | "stressed" | "thin" | "within_observed_range";

export interface ExitReality {
  condition: ExitCondition;
  reserveSharePct: number | null;
  turnoverSharePct: number | null;
  reserveNeededForLowPressure: number | null;
  volumeNeededForLowPressure: number | null;
}

export interface PoolCapacityReading {
  address: string;
  dex: string | null;
  reserveUsd: number;
  volume24hUsd: number | null;
}

export function selectBestScreenedPool(pools: PoolCapacityReading[]): (PoolCapacityReading & { volume24hUsd: number; screenedCapacityUsd: number }) | null {
  let best: (PoolCapacityReading & { volume24hUsd: number; screenedCapacityUsd: number }) | null = null;
  for (const pool of pools) {
    if (!Number.isFinite(pool.reserveUsd) || pool.reserveUsd <= 0 || pool.volume24hUsd == null || !Number.isFinite(pool.volume24hUsd) || pool.volume24hUsd <= 0) continue;
    const screenedCapacityUsd = Math.min(pool.reserveUsd * 0.02, pool.volume24hUsd * 0.25);
    if (screenedCapacityUsd > (best?.screenedCapacityUsd ?? 0)) best = { ...pool, volume24hUsd: pool.volume24hUsd, screenedCapacityUsd };
  }
  return best;
}

export function assessExitReality(amountUsd: number, reserveUsd: number | null | undefined, volume24hUsd: number | null | undefined): ExitReality {
  if (!Number.isFinite(amountUsd) || amountUsd <= 0 || reserveUsd == null || !Number.isFinite(reserveUsd) || reserveUsd <= 0 || volume24hUsd == null || !Number.isFinite(volume24hUsd) || volume24hUsd < 0) {
    return { condition: "unavailable", reserveSharePct: null, turnoverSharePct: null, reserveNeededForLowPressure: null, volumeNeededForLowPressure: null };
  }

  const reserveShare = amountUsd / reserveUsd;
  const turnoverShare = volume24hUsd === 0 ? Infinity : amountUsd / volume24hUsd;
  const condition: ExitCondition = volume24hUsd === 0 ? "no_trading"
    : reserveShare > 0.10 || turnoverShare > 1 ? "stressed"
    : reserveShare > 0.02 || turnoverShare > 0.25 ? "thin"
    : "within_observed_range";

  return {
    condition,
    reserveSharePct: Math.round(reserveShare * 10_000) / 100,
    turnoverSharePct: Number.isFinite(turnoverShare) ? Math.round(turnoverShare * 10_000) / 100 : null,
    reserveNeededForLowPressure: amountUsd / 0.02,
    volumeNeededForLowPressure: amountUsd / 0.25,
  };
}
