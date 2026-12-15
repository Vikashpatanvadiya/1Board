import { liveRefresh } from "@/lib/server/live-refresh";
import { withHistoryLock } from "@/lib/server/history-lock";
/**
 * Launchpad survival study.
 *
 * ## Why this is a sample, not a census
 *
 * Solana mints roughly 40–50k new pools a day, and CoinGecko's
 * `/onchain/networks/solana/new_pools` feed returns 20 per page covering only a
 * few minutes of block time. Reading every pool would cost millions of calls a
 * month. On the Demo plan (10,000 calls/month) the only honest design is a
 * periodic sample: capture a window of new pools, then follow those exact pools
 * forward in time.
 *
 * So every figure here is "of the pools we sampled", with the denominator shown
 * in the UI. Nothing is extrapolated to the whole chain, and a checkpoint no
 * pool has reached yet reports `null` rather than a guess.
 *
 * Analyst access does not change this collector's forward-sampling method.
 *
 * Data source: CoinGecko API (https://www.coingecko.com/en/api).
 */
import {
  MULTI_POOL_LIMIT,
  getNewPools,
  getPoolsMulti,
  getSolanaDexes,
} from "@/lib/coingecko/endpoints";
import type { CgPool } from "@/lib/coingecko/types";
import { readSnapshot, writeSnapshot } from "@/lib/store";
import type {
  CheckpointLabel,
  CurvePoint,
  LivePool,
  SurvivalMeta,
  SurvivalPayload,
  SurvivalRate,
  SurvivalRow,
} from "@/lib/types";

/** A pool below this much USD in reserves is treated as dead. */
export const LIQUIDITY_FLOOR_USD = 1_000;

/** 24h volume below this is "still listed but nobody is trading it". */
export const ACTIVITY_FLOOR_USD = 100;

export const CHECKPOINTS: { label: CheckpointLabel; minutes: number }[] = [
  { label: "1h", minutes: 60 },
  { label: "6h", minutes: 360 },
  { label: "24h", minutes: 1_440 },
  { label: "7d", minutes: 10_080 },
  { label: "30d", minutes: 43_200 },
];

const HORIZON_MINUTES = 43_200;

// ─────────────────────────── registry ───────────────────────────

export interface Observation {
  quality?: "observed" | "legacy_zero_unverified";
  at: string;
  ageMinutes: number;
  reserveUsd: number;
  volume24hUsd: number;
  txns24h: number;
}

export interface TrackedPool {
  address: string;
  name: string;
  symbol: string;
  baseTokenAddress: string;
  dex: string;
  createdAt: string;
  firstSeenAt: string;
  initialReserveUsd: number;
  observations: Observation[];
  lastCheckedAt: string;
  retired: boolean;
  missingChecks?: string[];
}

export interface CohortRegistry {
  version: 1;
  trackingSince: string | null;
  captureRuns: number;
  pools: Record<string, TrackedPool>;
}

export function emptyRegistry(): CohortRegistry {
  return { version: 1, trackingSince: null, captureRuns: 0, pools: {} };
}

export async function loadRegistry(): Promise<CohortRegistry> {
  const r = await readSnapshot<CohortRegistry>("cohorts");
  if (!r || r.version !== 1 || typeof r.pools !== "object") return emptyRegistry();
  // Old collector versions encoded unresolved pools as all-zero observations.
  // They cannot now be distinguished from actual zero readings; exclude conservatively.
  for (const pool of Object.values(r.pools)) for (const obs of pool.observations) {
    if (!obs.quality && obs.reserveUsd === 0 && obs.volume24hUsd === 0 && obs.txns24h === 0) obs.quality = "legacy_zero_unverified";
  }
  return r;
}

export function saveRegistry(r: CohortRegistry) {
  return writeSnapshot("cohorts", r);
}

// ─────────────────────────── parsing ───────────────────────────

function num(v: string | null | undefined): number {
  if (v == null || v === "") throw new Error("Pool observation is missing a required numeric field");
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new Error("Invalid pool observation");
  return n;
}

function minutesBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(fromIso);
  const b = Date.parse(toIso);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.max(0, (b - a) / 60_000);
}

function dexOf(pool: CgPool): string {
  return pool.relationships?.dex?.data?.id ?? "unknown";
}

function baseTokenAddressOf(pool: CgPool): string {
  // relationship ids look like "solana_<mint>"
  const id = pool.relationships?.base_token?.data?.id ?? "";
  const idx = id.indexOf("_");
  return idx >= 0 ? id.slice(idx + 1) : id;
}

/** Pool names come back HTML-escaped, e.g. "S&amp;P6900 / SOL". */
function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

function nameOf(pool: CgPool): string {
  return decodeEntities(pool.attributes.name);
}

function symbolOf(pool: CgPool): string {
  // pool names are "BASE / QUOTE"
  const name = nameOf(pool);
  const [base] = name.split("/");
  return (base || name).trim();
}

function observationFrom(pool: CgPool, at: string): Observation {
  const a = pool.attributes;
  const tx = a.transactions?.h24;
  return {
    quality: "observed",
    at,
    ageMinutes: Math.round(minutesBetween(a.pool_created_at, at)),
    reserveUsd: num(a.reserve_in_usd),
    volume24hUsd: num(a.volume_usd?.h24),
    txns24h: (tx?.buys ?? 0) + (tx?.sells ?? 0),
  };
}

// ─────────────────────────── collection ───────────────────────────

/**
 * Samples the newest pools and folds them into the registry.
 * Costs exactly `pages` API calls.
 */
export async function captureNewPools(
  registry: CohortRegistry,
  pages: number
): Promise<{ added: number; seen: number }> {
  const now = new Date().toISOString();
  let added = 0;
  let seen = 0;

  for (let page = 1; page <= pages; page++) {
    const { data } = await getNewPools(page, { noCache: true });
    for (const pool of data) {
      seen++;
      const addr = pool.attributes.address;
      if (!addr) continue;
      const existing = registry.pools[addr];
      const obs = observationFrom(pool, now);
      if (existing) {
        existing.observations.push(obs);
        existing.lastCheckedAt = now;
        continue;
      }
      registry.pools[addr] = {
        address: addr,
        name: nameOf(pool),
        symbol: symbolOf(pool),
        baseTokenAddress: baseTokenAddressOf(pool),
        dex: dexOf(pool),
        createdAt: pool.attributes.pool_created_at,
        firstSeenAt: now,
        initialReserveUsd: num(pool.attributes.reserve_in_usd),
        observations: [obs],
        lastCheckedAt: now,
        retired: false,
      };
      added++;
    }
  }

  registry.captureRuns += 1;
  if (!registry.trackingSince) registry.trackingSince = now;
  return { added, seen };
}

/** The next checkpoint a pool still needs an observation for, if any. */
function nextDueCheckpoint(pool: TrackedPool, nowIso: string): CheckpointLabel | null {
  const age = minutesBetween(pool.createdAt, nowIso);
  for (const cp of CHECKPOINTS) {
    if (age < cp.minutes) return null; // not old enough for this or any later one
    if (age > cp.minutes * 1.25) continue; // missed window; never backfill it
    const covered = pool.observations.some(
      (o) => o.quality !== "legacy_zero_unverified" && o.ageMinutes >= cp.minutes && o.ageMinutes <= cp.minutes * 1.25
    );
    if (!covered) return cp.label;
  }
  return null;
}

/**
 * Re-reads pools that have crossed a checkpoint since the last run, 30 at a
 * time. Costs ceil(due / 30) calls, capped by `maxCalls`.
 */
export async function checkpointDuePools(
  registry: CohortRegistry,
  maxCalls: number
): Promise<{ checked: number; calls: number; retired: number }> {
  const now = new Date().toISOString();
  let retired = 0;

  const due: TrackedPool[] = [];
  for (const pool of Object.values(registry.pools)) {
    if (pool.retired) continue;
    if (minutesBetween(pool.createdAt, now) > HORIZON_MINUTES) {
      pool.retired = true;
      retired++;
      continue;
    }
    if (nextDueCheckpoint(pool, now)) due.push(pool);
  }

  // Oldest checkpoint debt first, so long-horizon data is never starved by the
  // constant stream of fresh 1h checks.
  due.sort(
    (a, b) =>
      minutesBetween(b.createdAt, now) - minutesBetween(a.createdAt, now)
  );

  const batches: TrackedPool[][] = [];
  for (let i = 0; i < due.length && batches.length < maxCalls; i += MULTI_POOL_LIMIT) {
    batches.push(due.slice(i, i + MULTI_POOL_LIMIT));
  }

  let checked = 0;
  let calls = 0;
  for (const batch of batches) {
    const { data } = await getPoolsMulti(
      batch.map((p) => p.address),
      { noCache: true }
    );
    calls++;
    const byAddress = new Map(data.map((p) => [p.attributes.address, p]));
    for (const tracked of batch) {
      const fresh = byAddress.get(tracked.address);
      const at = new Date().toISOString();
      if (!fresh) {
        tracked.missingChecks = [...(tracked.missingChecks ?? []), at].slice(-100);
      } else {
        tracked.observations.push(observationFrom(fresh, at));
      }
      tracked.lastCheckedAt = at;
      checked++;
    }
  }

  return { checked, calls, retired };
}

// ─────────────────────────── analysis ───────────────────────────

/** The observation closest to a target age, searched within a tolerance band. */
function observationAt(pool: TrackedPool, targetMinutes: number): Observation | null {
  let best: Observation | null = null;
  let bestGap = Infinity;
  for (const o of pool.observations) {
    if (o.quality === "legacy_zero_unverified") continue;
    if (o.ageMinutes < targetMinutes) continue;
    if (o.ageMinutes > targetMinutes * 1.25) continue;
    const gap = Math.abs(o.ageMinutes - targetMinutes);
    if (gap < bestGap) {
      best = o;
      bestGap = gap;
    }
  }
  return best;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function ratesFor(pools: TrackedPool[]): SurvivalRate[] {
  return CHECKPOINTS.map(({ label, minutes }) => {
    let matured = 0;
    let alive = 0;
    let active = 0;
    for (const pool of pools) {
      const obs = observationAt(pool, minutes);
      if (!obs) continue;
      matured++;
      if (obs.reserveUsd >= LIQUIDITY_FLOOR_USD) alive++;
      if (obs.volume24hUsd >= ACTIVITY_FLOOR_USD) active++;
    }
    return {
      label,
      sampleSize: matured,
      pct: matured > 0 ? round1((alive / matured) * 100) : null,
      activePct: matured > 0 ? round1((active / matured) * 100) : null,
    };
  });
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

/** Day-resolution survival curve, only for days the sample actually covers. */
function curveFor(pools: TrackedPool[]): CurvePoint[] {
  const points: CurvePoint[] = [];
  for (let day = 0; day <= 30; day++) {
    const target = day === 0 ? 60 : day * 1_440;
    let matured = 0;
    let alive = 0;
    for (const pool of pools) {
      const obs = observationAt(pool, target);
      if (!obs) continue;
      matured++;
      if (obs.reserveUsd >= LIQUIDITY_FLOOR_USD) alive++;
    }
    points.push({
      day,
      sampleSize: matured,
      pct: matured > 0 ? round1((alive / matured) * 100) : null,
    });
  }
  return points;
}

function prettyDex(id: string, names: Map<string, string>): string {
  const known = names.get(id);
  if (known) return known;
  return id
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function rowFor(
  launchpad: string,
  label: string,
  pools: TrackedPool[]
): SurvivalRow {
  const initials = pools.map((p) => p.initialReserveUsd).filter((n) => n > 0);
  return {
    launchpad,
    launchpadLabel: label,
    totalTokens: pools.length,
    avgInitialLiquidity:
      initials.length > 0
        ? Math.round(initials.reduce((a, b) => a + b, 0) / initials.length)
        : 0,
    medianInitialLiquidity: Math.round(median(initials)),
    rates: ratesFor(pools),
    curve: curveFor(pools),
  };
}

function formatAge(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)}m`;
  if (minutes < 1_440) return `${Math.round(minutes / 60)}h`;
  return `${Math.round(minutes / 1_440)}d`;
}

function liveFrom(pool: TrackedPool, label: string): LivePool {
  const last = pool.observations.filter(o => o.quality !== "legacy_zero_unverified").slice(-1)[0];
  const age = last?.ageMinutes ?? 0;
  const reserve = last?.reserveUsd ?? 0;
  const status: LivePool["status"] =
    age < 60 ? "new" : reserve >= LIQUIDITY_FLOOR_USD ? "alive" : "dead";
  return {
    id: pool.address,
    address: pool.address,
    name: pool.name,
    symbol: pool.symbol,
    baseTokenAddress: pool.baseTokenAddress,
    launchpad: pool.dex,
    launchpadLabel: label,
    initialLiquidity: Math.round(pool.initialReserveUsd),
    currentLiquidity: Math.round(reserve),
    priceUsd: null,
    volume24hUsd: Math.round(last?.volume24hUsd ?? 0),
    txns24h: last?.txns24h ?? 0,
    uniqueTraders24h: 0,
    createdAt: pool.createdAt,
    ageMinutes: Math.round(age),
    age: formatAge(age),
    status,
  };
}

/** Builds the dashboard payload from the registry. Makes no API calls. */
export async function computeSurvival(
  registry: CohortRegistry,
  dexNames: Map<string, string> = new Map()
): Promise<SurvivalPayload> {
  const pools = Object.values(registry.pools);

  const byDex = new Map<string, TrackedPool[]>();
  for (const p of pools) {
    const list = byDex.get(p.dex) ?? [];
    list.push(p);
    byDex.set(p.dex, list);
  }

  const rows = Array.from(byDex.entries())
    .filter(([, list]) => list.length >= 5) // too small to say anything about
    .map(([dex, list]) => rowFor(dex, prettyDex(dex, dexNames), list))
    .sort((a, b) => b.totalTokens - a.totalTokens);

  const overall = rowFor("all", "All launchpads", pools);

  const matureCheckpoints = overall.rates
    .filter((r) => r.sampleSize > 0)
    .map((r) => r.label);

  const livePools = pools
    .filter(pool => pool.observations.some(o => o.quality !== "legacy_zero_unverified"))
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 24)
    .map((p) => liveFrom(p, prettyDex(p.dex, dexNames)));

  const meta: SurvivalMeta = {
    capturedAt: pools.reduce((latest, pool) => {
      const at = pool.observations[pool.observations.length - 1]?.at;
      return at && at > latest ? at : latest;
    }, registry.trackingSince ?? new Date().toISOString()),
    trackingSince: registry.trackingSince,
    poolsTracked: pools.length,
    captureRuns: registry.captureRuns,
    liquidityFloorUsd: LIQUIDITY_FLOOR_USD,
    activityFloorUsd: ACTIVITY_FLOOR_USD,
    matureCheckpoints,
    samplingNote:
      `Sample of ${pools.length.toLocaleString()} Solana pools captured from CoinGecko's ` +
      `new_pools feed over ${registry.captureRuns} collection runs, then followed forward. ` +
      `Solana creates roughly 40–50k pools a day, so this is a sample rather than a census; ` +
      `each figure shows the number of pools behind it.`,
    // This collector samples new_pools even when the key has Analyst access.
    usedMegafilter: false,
  };

  return { meta, rows, overall, livePools };
}

export async function getDexNames(): Promise<Map<string, string>> {
  try {
    const { data } = await getSolanaDexes();
    return new Map(data.map((d) => [d.id, d.attributes.name]));
  } catch {
    return new Map();
  }
}

/**
 * One collector pass: sample new pools, checkpoint matured ones, persist.
 *
 * Budget: `capturePages` + up to `maxCheckpointCalls` API calls.
 */
async function collectSurvival(
  { capturePages = 2, maxCheckpointCalls = 6 } = {}
): Promise<{
  added: number;
  seen: number;
  checked: number;
  checkpointCalls: number;
  retired: number;
  poolsTracked: number;
}> {
  if (!Number.isInteger(capturePages) || capturePages < 1 || capturePages > 10 || !Number.isInteger(maxCheckpointCalls) || maxCheckpointCalls < 0 || maxCheckpointCalls > 20) throw new Error("Invalid collector budget");
  const registry = await loadRegistry();
  const capture = await captureNewPools(registry, capturePages);
  const checkpoints = await checkpointDuePools(registry, maxCheckpointCalls);

  const dexNames = await getDexNames();
  const payload = await computeSurvival(registry, dexNames);

  if (!await saveRegistry(registry)) throw new Error("Cohort persistence failed; collection has not been committed.");
  await writeSnapshot("survival", payload);

  return {
    ...capture,
    checked: checkpoints.checked,
    checkpointCalls: checkpoints.calls,
    retired: checkpoints.retired,
    poolsTracked: Object.keys(registry.pools).length,
  };
}

/** Reads the last computed payload without touching the API. */
export async function readSurvival(): Promise<SurvivalPayload | null> {
  const registry = await loadRegistry();
  if (Object.keys(registry.pools).length > 0) return computeSurvival(registry);
  return readSnapshot<SurvivalPayload>("survival");
}

export async function runSurvivalCollector(options: { capturePages?: number; maxCheckpointCalls?: number } = {}) {
  return liveRefresh("collector:survival", () => withHistoryLock("survival", () => collectSurvival(options)));
}
