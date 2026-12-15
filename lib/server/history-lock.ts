import { randomUUID } from "node:crypto";

/** Serialize history read/modify/write across Vercel instances. Contention is
 * surfaced to the existing stale-snapshot path rather than overwriting history.
 */
export async function withHistoryLock<T>(
  name: string,
  work: () => Promise<T>,
  send: typeof fetch = fetch,
): Promise<T> {
  const url = process.env.KV_REST_API_URL?.replace(/\/$/, "");
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) {
    if (process.env.VERCEL) throw new Error("Persistent history storage is not configured.");
    return work();
  }
  const key = `control:lock:${name}`;
  const owner = randomUUID();
  async function command(args: (string | number)[]): Promise<unknown> {
    const response = await send(url!, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(args),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error("History lock storage unavailable.");
    const body = await response.json() as { result?: unknown; error?: string };
    if (body.error) throw new Error("History lock command failed.");
    return body.result;
  }
  // All callers must finish within the lease, including upstream retries.
  if (await command(["SET", key, owner, "NX", "EX", 300]) !== "OK") {
    throw new Error("History refresh already running.");
  }
  try {
    return await work();
  } finally {
    // An expired owner's cleanup must never delete a newer owner's lease.
    await command(["EVAL", "if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('del',KEYS[1]) else return 0 end", 1, key, owner]).catch(() => undefined);
  }
}
