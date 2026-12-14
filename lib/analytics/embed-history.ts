/**
 * Append-only snapshot collector for pool liquidity and holder counts.
 *
 * CoinGecko does NOT expose historical liquidity or holder timeseries on the
 * Demo/Pro plan — only the current values come back in the pool attributes.
 * We therefore build our own history by appending one point per collector run.
 *
 * The first run stores a single point. Any embed request made before two runs
 * have accumulated will display "Not enough historical data yet. History
 * available from <date>."
 *
 * Data is stored under a per-asset key in the snapshot store so it survives
 * between deployments on KV, and on the filesystem for local development.
 *
 * Data source: CoinGecko API — https://www.coingecko.com/en/api
 */

import { getPoolsMulti } from "@/lib/coingecko/endpoints";
import { readSnapshot, writeSnapshot } from "@/lib/store";
import type { LiquidityPoint, HolderPoint, Timeframe } from "@/lib/chart-types";

/** Minimum number of points required before we show a chart. */
const MIN_POINTS = 2;

/** Maximum history we keep per asset (≈ 180 days at once per day). */
const MAX_ENTRIES = 180;

// ── Snapshot shape stored on disk / KV ──────────────────────────────────────

interface PoolLiqHistory {
  version: 1;
  poolAddress: string;
  points: LiquidityPoint[];
  collectedFrom: string; // ISO of first point
}

interface PoolHolderHistory {
  version: 1;
  assetKey: string;
  points: HolderPoint[];
  collectedFrom: string;
}

// ── Storage key helpers ──────────────────────────────────────────────────────

function liqKey(poolAddress: string) {
  return `embed-liq-${poolAddress.slice(0, 24)}`;
}

function holderKey(assetKey: string) {
  return `embed-holders-${assetKey.slice(0, 24)}`;
}

// ── Liquidity snapshot collection ───────────────────────────────────────────

/**
 * Appends the current reserve_in_usd for `poolAddress` to its history.
 * Called by the cron route or the API endpoint when fresh data is needed.
 */
export async function appendLiquidityPoint(poolAddress: string): Promise<void> {
  let res;
  try {
    res = await getPoolsMulti([poolAddress]);
  } catch {
    return; // Don't corrupt history on upstream error
  }
  const pool = res.data?.[0];
  if (!pool) return;

  const liq = Number(pool.attributes.reserve_in_usd ?? 0);
  if (!Number.isFinite(liq) || liq <= 0) return;

  const key = liqKey(poolAddress);
  const existing = (await readSnapshot<PoolLiqHistory>(key)) ?? {
    version: 1,
    poolAddress,
    points: [],
    collectedFrom: new Date().toISOString(),
  };

  const now = Math.floor(Date.now() / 1000);
  existing.points.push({ timestamp: now, liquidityUsd: liq });
  existing.points = dedupAndTrim(existing.points, MAX_ENTRIES);
  await writeSnapshot(key, existing);
}

/**
 * Returns stored liquidity history for `poolAddress` filtered to `range`, or
 * null with a note if not enough points have been collected yet.
 */
export async function getLiquidityHistory(
  poolAddress: string,
  range: Timeframe
): Promise<{ points: LiquidityPoint[]; collectedFrom: string | null; enough: boolean }> {
  const key = liqKey(poolAddress);
  const stored = await readSnapshot<PoolLiqHistory>(key);
  if (!stored || stored.points.length === 0) {
    return { points: [], collectedFrom: null, enough: false };
  }

  const cutoff = rangeToUnixCutoff(range);
  const filtered = stored.points.filter((p) => p.timestamp >= cutoff);

  return {
    points: filtered,
    collectedFrom: stored.collectedFrom,
    enough: filtered.length >= MIN_POINTS,
  };
}

// ── Holder snapshot collection ───────────────────────────────────────────────

/**
 * Appends a holder count snapshot.
 * `holderCount` comes from the CoinGecko holder endpoint (Pro) or Helius.
 * The caller is responsible for fetching the value; this only persists it.
 */
export async function appendHolderPoint(
  assetKey: string,
  holderCount: number
): Promise<void> {
  if (!Number.isFinite(holderCount) || holderCount <= 0) return;

  const key = holderKey(assetKey);
  const existing = (await readSnapshot<PoolHolderHistory>(key)) ?? {
    version: 1,
    assetKey,
    points: [],
    collectedFrom: new Date().toISOString(),
  };

  const now = Math.floor(Date.now() / 1000);
  existing.points.push({ timestamp: now, holders: holderCount });
  existing.points = dedupAndTrim(existing.points, MAX_ENTRIES);
  await writeSnapshot(key, existing);
}

export async function getHolderHistory(
  assetKey: string,
  range: Timeframe
): Promise<{ points: HolderPoint[]; collectedFrom: string | null; enough: boolean }> {
  const key = holderKey(assetKey);
  const stored = await readSnapshot<PoolHolderHistory>(key);
  if (!stored || stored.points.length === 0) {
    return { points: [], collectedFrom: null, enough: false };
  }

  const cutoff = rangeToUnixCutoff(range);
  const filtered = stored.points.filter((p) => p.timestamp >= cutoff);
  return {
    points: filtered,
    collectedFrom: stored.collectedFrom,
    enough: filtered.length >= MIN_POINTS,
  };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function rangeToUnixCutoff(range: Timeframe): number {
  const days: Record<Timeframe, number> = { "24h": 1, "7d": 7, "30d": 30, "90d": 90 };
  return Math.floor(Date.now() / 1000) - days[range] * 86_400;
}

function dedupAndTrim<T extends { timestamp: number }>(
  points: T[],
  max: number
): T[] {
  const seen = new Map<number, T>();
  for (const p of points) seen.set(p.timestamp, p);
  return Array.from(seen.values())
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-max);
}

/** Downsample to at most `target` points, keeping first and last. */
export function downsample<T>(points: T[], target: number): T[] {
  if (points.length <= target) return points;
  const result: T[] = [points[0]];
  const step = (points.length - 2) / (target - 2);
  for (let i = 1; i < target - 1; i++) {
    result.push(points[Math.round(i * step)]);
  }
  result.push(points[points.length - 1]);
  return result;
}
