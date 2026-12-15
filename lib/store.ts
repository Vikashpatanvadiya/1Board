import { sourceMetadata } from "@/lib/coingecko/provenance";
/**
 * Snapshot persistence.
 *
 * The dashboard's longitudinal data (pool cohorts, weekly sector shares) has to
 * survive between collector runs. Two backends:
 *
 *   fs  — JSON under data/snapshots/. The default; works locally and lets the
 *         accumulated cohort history be committed to the repo so a judge can
 *         clone and see real survival curves immediately.
 *   kv  — Upstash Redis REST, used when KV_REST_API_URL + KV_REST_API_TOKEN are
 *         set. Needed on Vercel, whose filesystem is read-only at runtime.
 */
import fs from "node:fs/promises";
import path from "node:path";

export type SnapshotName =
  | "cohorts"
  | "survival"
  | "narratives"
  | "narrative-history"
  | "narrative-proof-history"
  | "treasury"
  | "recap-index"
  | string; // embed-liq-* and embed-holders-* are dynamic

const KV_URL = () => process.env.KV_REST_API_URL?.replace(/\/$/, "");
const KV_TOKEN = () => process.env.KV_REST_API_TOKEN;

function kvConfigured() {
  return Boolean(KV_URL() && KV_TOKEN());
}

export function snapshotDir() {
  return process.env.SNAPSHOT_DIR || path.join(process.cwd(), "data", "snapshots");
}

function filePath(name: string) {
  return path.join(snapshotDir(), `${name}.json`);
}

async function kvGet<T>(name: string): Promise<T | null> {
  const res = await fetch(`${KV_URL()}/get/${encodeURIComponent(name)}`, {
    headers: { Authorization: `Bearer ${KV_TOKEN()}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { result?: string | null };
  if (!body.result) return null;
  try {
    return JSON.parse(body.result) as T;
  } catch {
    return null;
  }
}

async function kvSet(name: string, value: unknown): Promise<void> {
  const response = await fetch(`${KV_URL()}/set/${encodeURIComponent(name)}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${KV_TOKEN()}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(value),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Snapshot KV write failed");
  const body = await response.json() as { result?: string; error?: string };
  if (body.error || body.result !== "OK") throw new Error("Snapshot KV write rejected");
}

/** Reads a snapshot, or null when it has never been written. */
export async function readSnapshot<T>(name: SnapshotName | string): Promise<T | null> {
  if (kvConfigured()) {
    try {
      const fromKv = await kvGet<T>(name);
      if (fromKv) return fromKv;
    } catch { /* Retain filesystem fallback during a KV outage. */ }
  }
  try {
    return JSON.parse(await fs.readFile(filePath(name), "utf8")) as T;
  } catch {
    return null;
  }
}

/** Writes a snapshot. Silently no-ops if the target is not writable. */
export async function writeSnapshot(
  name: SnapshotName | string,
  value: unknown
): Promise<boolean> {
  const provenance = sourceMetadata();
  if (provenance && value && typeof value === "object" && ("capturedAt" in value || "meta" in value || "generatedAt" in value)) value = { ...value, ...provenance };
  if (kvConfigured()) {
    try {
      await kvSet(name, value);
      return true;
    } catch {
      return false;
    }
  }
  try {
    await fs.mkdir(snapshotDir(), { recursive: true });
    const temporary = `${filePath(name)}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(temporary, JSON.stringify(value, null, 2), "utf8");
    await fs.rename(temporary, filePath(name));
    return true;
  } catch {
    return false;
  }
}

export type Snapshot<T> = {
  /** ISO timestamp of when the collector produced this. */
  capturedAt: string;
  /** Where the numbers came from, shown in the UI for attribution. */
  source: string;
  data: T;
};

export function wrap<T>(data: T, source = "CoinGecko API"): Snapshot<T> {
  return { capturedAt: new Date().toISOString(), source, data };
}
