import { upstreamMaxAge } from "@/lib/freshness";
/**
 * CoinGecko API client.
 *
 * Supports both the Demo plan (30 req/min, 10,000 calls/month) and the Pro/Analyst
 * plan (500 req/min, higher monthly allowance). Set COINGECKO_PLAN=pro in your .env
 * to unlock Analyst+ endpoints: Fear & Greed, Global Market Cap chart,
 * Top Gainers/Losers, News, OHLC Range, and pool megafilter.
 *
 * Data source: CoinGecko API — https://www.coingecko.com/en/api
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { recordSource } from "./provenance";
import { validateUpstream } from "./validate";
import Coingecko from "@coingecko/coingecko-typescript";
import { liveRefresh } from "@/lib/server/live-refresh";

export type Plan = "demo" | "pro";

/** Calls/minute we allow ourselves, kept under the plan ceiling on purpose. */
const RPM: Record<Plan, number> = { demo: 25, pro: 450 };
const configuredPlan = process.env.COINGECKO_PLAN?.toLowerCase();
const isProEnvironment = configuredPlan === "pro" || configuredPlan === "analyst";

/** One reusable SDK client for all server-side CoinGecko calls. */
const client = new Coingecko({
  proAPIKey: isProEnvironment
    ? process.env.COINGECKO_API_KEY
    : undefined,
  demoAPIKey: isProEnvironment
    ? undefined
    : process.env.COINGECKO_API_KEY,
  environment: isProEnvironment ? "pro" : "demo",
  maxRetries: 2,
  timeout: 20_000,
});

export function getPlan(): Plan {
  const explicit = process.env.COINGECKO_PLAN?.toLowerCase();
  if (explicit === "pro" || explicit === "analyst") return "pro";
  if (explicit === "demo") return "demo";
  return "demo";
}

export function getApiKey(): string | undefined {
  return process.env.COINGECKO_API_KEY?.trim() || undefined;
}

export function hasApiKey(): boolean {
  return Boolean(getApiKey());
}

// ─────────────────────────── rate limiter ───────────────────────────
// Single in-process queue. Serialises every outbound call and spaces them so
// we never trip a 429 under normal operation.

let queueTail: Promise<void> = Promise.resolve();
let lastStart = 0;

function minGapMs() {
  return Math.ceil(60_000 / RPM[getPlan()]);
}

function sleep(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}

/** Runs `fn` after waiting out the inter-call gap. Calls are serialised. */
function schedule<T>(fn: () => Promise<T>): Promise<T> {
  const run = queueTail.then(async () => {
    const wait = lastStart + minGapMs() - Date.now();
    if (wait > 0) await sleep(wait);
    lastStart = Date.now();
  });
  // Keep the chain alive even if a call rejects.
  queueTail = run.then(
    () => undefined,
    () => undefined
  );
  return run.then(fn);
}

// ─────────────────────────── caches ───────────────────────────

type Entry = { expires: number; fetchedAt?: string; body: unknown };

const mem = new Map<string, Entry>();

function cacheDir() {
  return process.env.CG_CACHE_DIR || (process.env.VERCEL
    ? "/tmp/control-coingecko"
    : path.join(process.cwd(), ".cache", "coingecko"));
}

function keyFor(url: string) {
  return crypto.createHash("sha1").update(url).digest("hex").slice(0, 32);
}

async function readDisk(key: string): Promise<Entry | null> {
  try {
    const raw = await fs.readFile(path.join(cacheDir(), `${key}.json`), "utf8");
    return JSON.parse(raw) as Entry;
  } catch {
    return null;
  }
}

async function writeDisk(key: string, entry: Entry): Promise<void> {
  try {
    await fs.mkdir(cacheDir(), { recursive: true });
    await fs.writeFile(
      path.join(cacheDir(), `${key}.json`),
      JSON.stringify(entry),
      "utf8"
    );
  } catch {
    // A read-only filesystem (Vercel) is fine — the memory cache still works.
  }
}

// ─────────────────────────── call accounting ───────────────────────────

export type Usage = { month: string; calls: number; cacheHits: number; rateLimited: number };

let usage: Usage = { month: monthKey(), calls: 0, cacheHits: 0, rateLimited: 0 };

function monthKey() {
  return new Date().toISOString().slice(0, 7);
}

function usageFile() {
  return path.join(cacheDir(), "usage.json");
}

async function loadUsage(): Promise<void> {
  try {
    const raw = JSON.parse(await fs.readFile(usageFile(), "utf8")) as Usage;
    if (raw.month === monthKey()) usage = raw;
  } catch {
    // no counter yet
  }
}

let usageLoaded: Promise<void> | null = null;

async function bumpUsage(field: keyof Omit<Usage, "month">) {
  if (!usageLoaded) usageLoaded = loadUsage();
  await usageLoaded;
  if (usage.month !== monthKey()) {
    usage = { month: monthKey(), calls: 0, cacheHits: 0, rateLimited: 0 };
  }
  usage[field] += 1;
  await writeDisk("usage", { expires: 0, body: null }).catch(() => undefined);
  try {
    await fs.mkdir(cacheDir(), { recursive: true });
    await fs.writeFile(usageFile(), JSON.stringify(usage), "utf8");
  } catch {
    // read-only fs
  }
}

export async function getUsage(): Promise<Usage & { limit: number; plan: Plan }> {
  if (!usageLoaded) usageLoaded = loadUsage();
  await usageLoaded;
  const plan = getPlan();
  return {
    ...usage,
    plan,
    limit: plan === "pro" ? 500_000 : 10_000,
  };
}

// ─────────────────────────── errors ───────────────────────────

// Kept as an export for callers migrating from the old client. This is the
// SDK's actual base API error, so instanceof checks remain SDK-native.
export const CoinGeckoError = Coingecko.APIError;

export function isPlanGated(err: unknown): err is InstanceType<typeof Coingecko.APIError> {
  return err instanceof Coingecko.AuthenticationError || err instanceof Coingecko.PermissionDeniedError;
}

export class MissingKeyError extends Error {
  constructor() {
    super(
      "COINGECKO_API_KEY is not set. Copy .env.example to .env.local and add your key — see README."
    );
    this.name = "MissingKeyError";
  }
}

// ─────────────────────────── the fetcher ───────────────────────────

export type FetchOptions = {
  /** Cache lifetime in seconds. Default 300. */
  ttl?: number;
  /** Serve a stale cached copy rather than throwing when the API fails. */
  staleOnError?: boolean;
  /** Skip the cache entirely. */
  noCache?: boolean;
  /** Override the SDK retry count for this request. */
  maxRetries?: number;
};

const DEFAULT_TTL = 300;

/**
 * GET a CoinGecko endpoint.
 *
 * @param endpoint path beginning with "/", e.g. "/coins/markets"
 * @param query    query parameters; undefined/null values are dropped
 */
export async function cgFetch<T>(
  endpoint: string,
  query: Record<string, string | number | boolean | undefined | null> = {},
  opts: FetchOptions = {}
): Promise<T> {
  const key = getApiKey();
  if (!key) throw new MissingKeyError();

  const maxAge = upstreamMaxAge(endpoint, getPlan() === "pro");
  const ttl = maxAge === null ? opts.ttl ?? DEFAULT_TTL : Math.min(opts.ttl ?? DEFAULT_TTL, maxAge);

  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  }
  const suffix = qs.toString() ? `?${qs}` : "";
  const url = `${client.baseURL}${endpoint}${suffix}`;
  const ck = keyFor(`freshness-v3:${url}`);
  const now = Date.now();

  if (!opts.noCache) {
    const hit = mem.get(ck) ?? (await readDisk(ck));
    if (hit) {
      mem.set(ck, hit);
      if (hit.fetchedAt && hit.expires > now) {
        validateUpstream(endpoint, hit.body);
        recordSource({ endpoint, fetchedAt: hit.fetchedAt, cached: true, stale: false });
        await bumpUsage("cacheHits");
        return hit.body as T;
      }
    }
  }

  const run = async (): Promise<T> => {
    const overrides = opts.maxRetries === undefined ? {} : { maxRetries: opts.maxRetries };
    const ohlcId = endpoint.match(/^\/coins\/([^/]+)\/ohlc$/)?.[1];
    const chartId = endpoint.match(/^\/coins\/([^/]+)\/market_chart$/)?.[1];
    const tradeMint = endpoint.match(/^\/onchain\/networks\/solana\/tokens\/([^/]+)\/trades$/)?.[1];
    // Named methods verified against the official endpoint SDK Examples.
    const body = tradeMint ? await client.onchain.networks.tokens.trades.get(tradeMint, { network: "solana", per_page: 30 }, overrides) as T
      : ohlcId ? await client.coins.ohlc.get(ohlcId, { vs_currency: String(query.vs_currency ?? "usd"), days: String(query.days ?? 7) as NonNullable<Parameters<typeof client.coins.ohlc.get>[1]>["days"] }, overrides) as T
      : chartId ? await client.coins.marketChart.get(chartId, { vs_currency: String(query.vs_currency ?? "usd"), days: String(query.days ?? 7), ...(query.interval ? { interval: String(query.interval) as "daily" } : {}) }, overrides) as T
      : await client.get<T>(endpoint, {
      query,
      ...(opts.maxRetries === undefined ? {} : { maxRetries: opts.maxRetries }),
    });
    validateUpstream(endpoint, body);
    await bumpUsage("calls");
    const entry: Entry = { fetchedAt: new Date().toISOString(), expires: Date.now() + ttl * 1000, body };
    mem.set(ck, entry);
    if (mem.size > 500) mem.delete(mem.keys().next().value!);
    await writeDisk(ck, entry);
    return body;
  };

  try {
    const body = await liveRefresh(`cg:${ck}`, () => schedule(run));
    const saved = mem.get(ck);
    recordSource({ endpoint, fetchedAt: saved?.fetchedAt ?? new Date().toISOString(), cached: false, stale: false });
    return body;
  } catch (err) {
    if (err instanceof Coingecko.RateLimitError) await bumpUsage("rateLimited");
    if (opts.staleOnError) {
      const stale = mem.get(ck) ?? (await readDisk(ck));
      if (stale?.fetchedAt) {
        validateUpstream(endpoint, stale.body);
        recordSource({ endpoint, fetchedAt: stale.fetchedAt, cached: true, stale: true });
        return stale.body as T;
      }
    }
    throw err;
  }
}

// ─────────────────────────── plan introspection ───────────────────────────

export interface KeyInfo {
  plan: string;
  rate_limit_request_per_minute?: number;
  monthly_call_credit?: number;
  current_total_monthly_calls?: number;
  current_remaining_monthly_calls?: number;
}

/**
 * CoinGecko's own usage report for the key in use.
 *
 * Authoritative, unlike the local counter, so the dashboard prefers it and
 * falls back to `getUsage()` when the endpoint is unavailable.
 */
export async function getKeyInfo(): Promise<KeyInfo | null> {
  try {
    const remote = await client.key.get();
    return {
      plan: remote.plan,
      rate_limit_request_per_minute: remote.rate_limit_request_per_minute,
      monthly_call_credit: remote.monthly_call_credit,
      current_total_monthly_calls: remote.current_total_monthly_calls,
      current_remaining_monthly_calls: remote.current_remaining_monthly_calls,
    };
  } catch {
    return null;
  }
}
