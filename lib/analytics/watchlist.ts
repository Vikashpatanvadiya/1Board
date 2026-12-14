import type { TokenVerdict } from "../types/terminal";
import type { PoolCapacityReading } from "./exit-reality";
import { selectBestScreenedPool } from "./exit-reality";

export interface WatchReading { at: string; pools: PoolCapacityReading[]; partial: boolean }
export interface WatchEntry { mint: string; name: string; amountUsd: number; dropAlertPct: number; readings: WatchReading[] }
export const WATCH_LIMIT = 10;

export function readingFromToken(token: TokenVerdict, now = Date.now()): WatchReading {
  const at = Date.parse(token.generatedAt);
  if (token.stale || !Number.isFinite(at) || at > now + 60_000 || now - at > 15 * 60_000) throw new Error("Only a recent pool reading can become a baseline. The last saved check is preserved.");
  const pools = token.exitPools ?? [...(token.poolCapacity ?? []), ...(token.bestScreenedPool ? [token.bestScreenedPool] : [])];
  const known = Array.from(new Map(pools.filter(pool => Number.isFinite(pool.reserveUsd) && pool.reserveUsd >= 0 && pool.volume24hUsd != null && Number.isFinite(pool.volume24hUsd) && pool.volume24hUsd >= 0).map(pool => [pool.address, pool])).values());
  if (!known.length) throw new Error("No complete pool readings returned. The last saved check is preserved.");
  return { at: token.generatedAt, pools: known, partial: token.exitPools === undefined || token.poolCoverage?.complete !== true || known.length < pools.length };
}

export function appendWatchReading(entry: WatchEntry, reading: WatchReading): WatchEntry {
  const last = entry.readings[entry.readings.length - 1];
  if (last && Date.parse(reading.at) <= Date.parse(last.at)) return entry;
  return { ...entry, readings: [...entry.readings, reading].slice(-30) };
}

export function compareWatch(entry: WatchEntry) {
  const current = entry.readings[entry.readings.length - 1];
  const previous = entry.readings[entry.readings.length - 2];
  const best = current ? selectBestScreenedPool(current.pools) : null;
  const capacity = current ? best?.screenedCapacityUsd ?? 0 : null;
  if (!current || !previous) return { capacity, best, changePct: null, crossedBelow: false, venueChanged: false, comparable: 0, coverageChanged: false, signals: ["Baseline saved — check again for changes."] };
  const oldIds = new Set(previous.pools.map(pool => pool.address));
  const newIds = new Set(current.pools.map(pool => pool.address));
  const oldCommon = previous.pools.filter(pool => newIds.has(pool.address));
  const newCommon = current.pools.filter(pool => oldIds.has(pool.address));
  const oldBest = selectBestScreenedPool(oldCommon);
  const newBest = selectBestScreenedPool(newCommon);
  const oldCapacity = oldBest?.screenedCapacityUsd ?? 0;
  const newCapacity = newBest?.screenedCapacityUsd ?? 0;
  const coverageChanged = oldCommon.length !== previous.pools.length || newCommon.length !== current.pools.length || previous.partial !== current.partial;
  const changePct = oldCommon.length && oldCapacity > 0 ? (newCapacity / oldCapacity - 1) * 100 : null;
  const crossedBelow = oldCommon.length > 0 && oldCapacity >= entry.amountUsd && newCapacity < entry.amountUsd;
  const venueChanged = !!oldBest && !!newBest && oldBest.address !== newBest.address;
  const signals: string[] = [];
  if (!oldCommon.length) signals.push("Pool coverage changed — no comparable observations.");
  if (crossedBelow) signals.push("Position crossed below its capacity threshold.");
  if (changePct !== null && changePct <= -entry.dropAlertPct) signals.push(`Comparable capacity fell ${Math.abs(changePct).toFixed(1)}%.`);
  if (venueChanged) signals.push("Strongest comparable pool changed.");
  if (coverageChanged && oldCommon.length) signals.push("Coverage changed; change calculations use shared pools only.");
  if (!signals.length) signals.push("No configured change alert since the previous check.");
  return { capacity, best, changePct, crossedBelow, venueChanged, comparable: oldCommon.length, coverageChanged, signals };
}

export function parseWatchlist(raw: string): WatchEntry[] {
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value) || value.length > WATCH_LIMIT) throw new Error("Invalid saved watchlist.");
  for (const item of value) {
    if (!item || typeof item !== "object" || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(item.mint) || typeof item.name !== "string" || !Number.isFinite(item.amountUsd) || item.amountUsd <= 0 || !Number.isFinite(item.dropAlertPct) || item.dropAlertPct < 1 || item.dropAlertPct > 100 || !Array.isArray(item.readings) || item.readings.length > 30) throw new Error("Invalid saved watchlist.");
    for (const reading of item.readings) {
      if (!reading || !Number.isFinite(Date.parse(reading.at)) || typeof reading.partial !== "boolean" || !Array.isArray(reading.pools) || reading.pools.length > 201) throw new Error("Invalid saved reading.");
      for (const pool of reading.pools) if (!pool || typeof pool.address !== "string" || !(pool.dex === null || typeof pool.dex === "string") || !Number.isFinite(pool.reserveUsd) || pool.reserveUsd < 0 || !Number.isFinite(pool.volume24hUsd) || pool.volume24hUsd < 0) throw new Error("Invalid saved pool.");
    }
  }
  return value as WatchEntry[];
}
