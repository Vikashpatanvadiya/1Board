import { it } from "node:test";
import { strict as assert } from "node:assert";
import { createModuleSnapshots } from "../lib/server/module-snapshot";
import { recordSource } from "../lib/coingecko/provenance";
import { upstreamMaxAge, sourceTime } from "../lib/freshness";

it("refreshes an expired module automatically but reuses a fresh completed check", async () => {
  let now = Date.now(); let calls = 0; let disk: unknown = null;
  const load = createModuleSnapshots({ now: () => now, read: async () => disk, write: async (_key, value) => { disk = value; return true; } });
  const compute = async () => ({ capturedAt: new Date(now).toISOString(), price: ++calls });
  assert.equal((await load("test-module-expiry", 60, compute)).price, 1);
  now += 59_000; assert.equal((await load("test-module-expiry", 60, compute)).price, 1);
  now += 2_000; assert.equal((await load("test-module-expiry", 60, compute)).price, 2);
});
it("coalesces concurrent module computations", async () => {
  let calls = 0;
  const load = createModuleSnapshots({ now: Date.now, read: async () => null, write: async () => true });
  const compute = async () => { calls++; await new Promise(resolve => setTimeout(resolve, 5)); return { price: 20 }; };
  await Promise.all([load("test-module-concurrent", 60, compute), load("test-module-concurrent", 60, compute)]);
  assert.equal(calls, 1);
});
it("preserves source time and marks the fallback delayed after upstream failure", async () => {
  let now = Date.now(); const captured = new Date(now - 5000).toISOString();
  const load = createModuleSnapshots({ now: () => now, read: async () => null, write: async () => true });
  const first = await load("test-module-fallback", 60, async () => {
    recordSource({ endpoint: "/price", fetchedAt: captured, cached: false, stale: false }); return { price: 42 };
  });
  now += 61_000;
  const fallback = await load<{ price: number }>("test-module-fallback", 60, async () => { throw new Error("429"); });
  assert.equal(fallback.dataAsOf, captured); assert.equal(fallback.stale, true);
  assert.equal(fallback.refreshCompletedAt, first.refreshCompletedAt);
});
it("serves a new reading from memory if persistence fails", async () => {
  const load = createModuleSnapshots({ now: Date.now, read: async () => { throw new Error("KV unavailable"); }, write: async () => false });
  const first = await load("test-module-memory", 60, async () => ({ price: 9 }));
  assert.equal(first.persistence, "memory-only");
  const second = await load<{ price: number }>("test-module-memory", 60, async () => { throw new Error("must not call"); });
  assert.equal(second.dataAsOf, first.dataAsOf); assert.equal(second.stale, false);
});
it("does not present a legacy snapshot as current after a failed refresh", async () => {
  const date = "2026-12-01T00:00:00Z";
  const load = createModuleSnapshots({ now: Date.now, read: async () => ({ meta: { capturedAt: date }, value: 1 }), write: async () => true });
  const result = await load<{ value: number }>("test-module-legacy", 60, async () => { throw new Error("missing key"); });
  assert.equal(result.stale, true); assert.equal(result.dataAsOf, date);
});
it("caps upstream caches consistently with the module refresh contract", () => {
  assert.equal(upstreamMaxAge("/coins/top_gainers_losers", true), 60);
  assert.equal(upstreamMaxAge("/coins/solana/market_chart", true), 60);
  assert.equal(upstreamMaxAge("/global/fear_and_greed_chart", true), 300);
  assert.equal(upstreamMaxAge("/companies/public_treasury/solana", true), null);
  assert.equal(sourceTime({ dataAsOf: "invalid" }), null);
});
it("does not clear an explicit stale flag on a derived reading without upstream requests", async () => {
  const load = createModuleSnapshots({ now: Date.now, read: async () => null, write: async () => true });
  const result = await load("test-derived-stale", 60, async () => ({ price: 5, stale: true, capturedAt: "2026-12-01T00:00:00Z" }));
  assert.equal(result.stale, true);
  assert.equal(result.dataAsOf, "2026-12-01T00:00:00Z");
});
it("serves a fresh memory reading without waiting on an unavailable store", async () => {
  let reads = 0;
  const load = createModuleSnapshots({ now: Date.now, read: async () => { reads++; return null; }, write: async () => true });
  await load("test-memory-before-storage", 60, async () => ({ price: 7 }));
  const result = await load("test-memory-before-storage", 60, async () => ({ price: 8 }));
  assert.equal(result.price, 7);
  assert.equal(reads, 1);
});
