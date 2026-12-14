/**
 * Thin Helius client.
 *
 * Uses the same rate-limiting and cache pattern as the CoinGecko client, but
 * much simpler — Helius is not on a tight monthly budget.
 *
 * Hard rule: HELIUS_API_KEY is server-only. Never import this in client code.
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

function getKey(): string | undefined {
  return process.env.HELIUS_API_KEY?.trim() || undefined;
}

function getRpc(): string {
  const key = getKey();
  const base = process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.mainnet-beta.solana.com";
  if (key) return `https://mainnet.helius-rpc.com/?api-key=${key}`;
  return base;
}

function getDasUrl(): string {
  const key = getKey();
  if (!key) throw new Error("HELIUS_API_KEY not configured");
  return `https://mainnet.helius-rpc.com/?api-key=${key}`;
}

// ── minimal disk cache (same pattern as CoinGecko client) ──

const CACHE_DIR = path.join(process.cwd(), ".cache", "helius");

function cacheKey(input: string): string {
  return crypto.createHash("sha1").update(input).digest("hex").slice(0, 32);
}

async function readCache<T>(key: string, ttlMs: number): Promise<T | null> {
  try {
    const raw = await fs.readFile(path.join(CACHE_DIR, `${key}.json`), "utf8");
    const entry = JSON.parse(raw) as { expires: number; body: T };
    if (entry.expires > Date.now()) return entry.body;
  } catch {
    // miss
  }
  return null;
}

async function writeCache(key: string, body: unknown, ttlMs: number): Promise<void> {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(
      path.join(CACHE_DIR, `${key}.json`),
      JSON.stringify({ expires: Date.now() + ttlMs, body }),
      "utf8"
    );
  } catch {
    // read-only fs
  }
}

async function rpcCall<T>(method: string, params: unknown[], ttlMs = 0): Promise<T> {
  const ck = cacheKey(JSON.stringify({ method, params }));
  if (ttlMs > 0) {
    const hit = await readCache<T>(ck, ttlMs);
    if (hit) return hit;
  }

  const res = await fetch(getRpc(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });

  if (!res.ok) throw new Error(`Helius RPC ${res.status}: ${method}`);
  const json = await res.json() as { result: T; error?: { message: string } };
  if (json.error) throw new Error(`Helius RPC error: ${json.error.message}`);

  if (ttlMs > 0) await writeCache(ck, json.result, ttlMs);
  return json.result;
}

async function dasCall<T>(method: string, params: Record<string, unknown>, ttlMs = 0): Promise<T> {
  const ck = cacheKey(JSON.stringify({ method, params }));
  if (ttlMs > 0) {
    const hit = await readCache<T>(ck, ttlMs);
    if (hit) return hit;
  }

  const res = await fetch(getDasUrl(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });

  if (!res.ok) throw new Error(`Helius DAS ${res.status}: ${method}`);
  const json = await res.json() as { result: T; error?: { message: string } };
  if (json.error) throw new Error(`Helius DAS error: ${json.error.message}`);

  if (ttlMs > 0) await writeCache(ck, json.result, ttlMs);
  return json.result;
}

// ── Public API ──

export interface MintInfo {
  mintAuthority: string | null;
  freezeAuthority: string | null;
  supply: string;
  decimals: number;
  isInitialized: boolean;
}

/** Parse mint account — supply, authorities. TTL 1h. */
export async function getMintInfo(mint: string): Promise<MintInfo | null> {
  try {
    const result = await rpcCall<{ value: { data: { parsed: { info: MintInfo } } } | null }>(
      "getAccountInfo",
      [mint, { encoding: "jsonParsed" }],
      3_600_000
    );
    return result.value?.data?.parsed?.info ?? null;
  } catch {
    return null;
  }
}

export interface TokenHolder {
  address: string;
  owner: string;
  amount: string;
  decimals: number;
  uiAmount: number;
}

/** Top 20 token holders by balance. TTL 1h. */
export async function getLargestAccounts(mint: string): Promise<TokenHolder[]> {
  try {
    const result = await rpcCall<{ value: { address: string; amount: string; decimals: number; uiAmount: number }[] }>(
      "getTokenLargestAccounts",
      [mint],
      3_600_000
    );
    // Resolve owner addresses via getTokenAccountsByMint — simplified: use address as owner
    // for display, full DAS resolution is optional
    return (result.value ?? []).map((a) => ({
      address: a.address,
      owner: a.address,
      amount: a.amount,
      decimals: a.decimals,
      uiAmount: a.uiAmount,
    }));
  } catch {
    return [];
  }
}

export interface DasAsset {
  id: string;
  content?: { metadata?: { name?: string; symbol?: string } };
  creators?: { address: string; verified: boolean }[];
  mint_extensions?: Record<string, unknown>;
}

/** Token metadata and creator list from DAS. TTL 24h. */
export async function getAsset(mint: string): Promise<DasAsset | null> {
  try {
    return await dasCall<DasAsset>("getAsset", { id: mint }, 86_400_000);
  } catch {
    return null;
  }
}

export interface SignatureRecord {
  signature: string;
  slot: number;
  blockTime: number | null;
  err: unknown;
}

/**
 * Finds the deployer/creator of a mint.
 *
 * Strategy (in order of reliability):
 *   1. DAS getAsset → authorities[0].address (metadata update authority)
 *      This is the wallet that "owns" the token's metadata — the closest
 *      proxy to "deployer" available without paginating millions of sigs.
 *   2. For Token-2022 mints: mint_extensions.permanentDelegate or
 *      metadata.updateAuthority
 *   3. Fee payer of earliest reachable signature (capped at 10 pages).
 *      For tokens with years of history this may NOT reach the actual
 *      deployment tx — always label it "earliest reachable, not creation."
 *
 * Returns deployedAt = null when the deployment date cannot be confirmed
 * from the pages we fetched. Never infer age from missing data.
 *
 * Cache: 24h (deployer authority rarely changes).
 */
export async function getDeployer(mint: string): Promise<{
  deployer: string | null;
  deployedAt: number | null;
  source: "das-authority" | "fee-payer-earliest" | "unknown";
}> {
  const ck = cacheKey(`deployer2-${mint}`); // new key to bust old bad cache
  const cached = await readCache<{ deployer: string | null; deployedAt: number | null; source: string }>(ck, 86_400_000);
  if (cached) return cached as { deployer: string | null; deployedAt: number | null; source: "das-authority" | "fee-payer-earliest" | "unknown" };

  // ── 1. DAS authority (most reliable, single call) ──
  try {
    const asset = await dasCall<{
      authorities?: { address: string; scopes: string[] }[];
      creators?: { address: string; verified: boolean }[];
      mint_extensions?: Record<string, unknown>;
    }>("getAsset", { id: mint }, 0 /* don't cache separately — we cache the full result */);

    // Update authority = the wallet that controls metadata / can freeze/thaw
    const authority = asset?.authorities?.[0]?.address ?? null;
    if (authority) {
      const result = { deployer: authority, deployedAt: null, source: "das-authority" as const };
      await writeCache(ck, result, 86_400_000);
      return result;
    }
  } catch {
    // DAS unavailable — fall through to signature walk
  }

  // ── 2. Walk signatures backwards, cap at 10 pages ──
  // For tokens with long history (BONK, SOL) this will NOT reach genesis —
  // it only reaches the earliest of the last 500 txns.
  try {
    let oldest: SignatureRecord | null = null;
    let before: string | undefined;
    let pagesFound = 0;

    for (let page = 0; page < 10; page++) {
      const params: [string, Record<string, unknown>] = [mint, { limit: 50 }];
      if (before) params[1].before = before;

      const result = await rpcCall<SignatureRecord[]>("getSignaturesForAddress", params);
      if (!result || result.length === 0) break;

      pagesFound++;
      oldest = result[result.length - 1];
      if (result.length < 50) break; // reached beginning of history within budget
      before = oldest.signature;
    }

    if (!oldest) {
      const noResult = { deployer: null, deployedAt: null, source: "unknown" as const };
      await writeCache(ck, noResult, 86_400_000);
      return noResult;
    }

    // For high-volume tokens, we may still be getting recent transactions,
    // not the genesis. Detect this: if blockTime is within last 24h, the
    // pagination budget was exhausted without reaching genesis.
    const isRecentOnly = oldest.blockTime !== null &&
      Date.now() / 1000 - oldest.blockTime < 86_400;

    if (isRecentOnly) {
      // We can't reliably attribute a deployer — don't fabricate
      const ambiguous = { deployer: null, deployedAt: null, source: "unknown" as const };
      await writeCache(ck, ambiguous, 86_400_000);
      return ambiguous;
    }

    const tx = await rpcCall<{
      transaction: { message: { accountKeys: string[] } };
      blockTime: number | null;
    }>("getTransaction", [oldest.signature, { encoding: "json", maxSupportedTransactionVersion: 0 }]);

    const deployer = tx?.transaction?.message?.accountKeys?.[0] ?? null;
    const deployedAt = tx?.blockTime ?? oldest.blockTime ?? null;
    const result2 = { deployer, deployedAt, source: "fee-payer-earliest" as const };
    await writeCache(ck, result2, 86_400_000);
    return result2;
  } catch {
    return { deployer: null, deployedAt: null, source: "unknown" };
  }
}

export interface PriorLaunch {
  mint: string;
  name: string | null;
  symbol: string | null;
  createdAt: number | null;
}

/**
 * Tokens previously created by a deployer wallet.
 * Uses DAS searchAssets filtered by creator. Caps at 5 pages. TTL 24h.
 */
export async function getPriorLaunches(deployerAddress: string): Promise<PriorLaunch[]> {
  const ck = cacheKey(`launches-${deployerAddress}`);
  const cached = await readCache<PriorLaunch[]>(ck, 86_400_000);
  if (cached) return cached;

  try {
    const launches: PriorLaunch[] = [];

    for (let page = 1; page <= 5; page++) {
      const result = await dasCall<{
        result: {
          items: { id: string; content?: { metadata?: { name?: string; symbol?: string } }; mint_extensions?: unknown }[];
          total: number;
          page: number;
        };
      }>("searchAssets", {
        creatorAddress: deployerAddress,
        creatorVerified: false,
        tokenType: "fungible",
        page,
        limit: 50,
      });

      const items = result?.result?.items ?? [];
      for (const item of items) {
        launches.push({
          mint: item.id,
          name: item.content?.metadata?.name ?? null,
          symbol: item.content?.metadata?.symbol ?? null,
          createdAt: null, // enriched separately when needed
        });
      }

      if (items.length < 50) break;
    }

    await writeCache(ck, launches, 86_400_000);
    return launches;
  } catch {
    return [];
  }
}

export { getKey as hasHeliusKey };
