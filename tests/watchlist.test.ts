import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { appendWatchReading, compareWatch, parseWatchlist, readingFromToken, type WatchEntry, type WatchReading } from "../lib/analytics/watchlist";
import type { TokenVerdict } from "../lib/types/terminal";

const mint = "So11111111111111111111111111111111111111112";
const pool = (address: string, reserveUsd: number) => ({ address, dex: address, reserveUsd, volume24hUsd: 100_000 });
const before: WatchReading = { at: "2026-12-14T00:00:00Z", partial: false, pools: [pool("a", 100_000), pool("b", 50_000)] };
const entry: WatchEntry = { mint, name: "SOL", amountUsd: 1_500, dropAlertPct: 25, readings: [before] };

describe("Daily watchlist comparisons", () => {
  it("detects a position crossing, a material decline, and a venue change", () => {
    const after = { ...before, at: "2026-12-14T01:00:00Z", pools: [pool("a", 20_000), pool("b", 50_000)] };
    const result = compareWatch(appendWatchReading(entry, after));
    assert.equal(result.crossedBelow, true);
    assert.equal(result.changePct, -50);
    assert.equal(result.venueChanged, true);
  });
  it("does not mislabel missing coverage as liquidity deterioration", () => {
    const result = compareWatch(appendWatchReading(entry, { ...before, at: "2026-12-14T01:00:00Z", pools: [pool("b", 50_000)] }));
    assert.equal(result.coverageChanged, true);
    assert.equal(result.changePct, 0);
    assert.equal(result.crossedBelow, false);
  });
  it("does not append cached or out-of-order snapshots", () => {
    assert.equal(appendWatchReading(entry, before), entry);
    assert.equal(appendWatchReading(entry, { ...before, at: "2026-12-13T00:00:00Z" }), entry);
  });
  it("caps history at 30 distinct captures", () => {
    let watched = entry;
    for (let day = 1; day <= 35; day++) watched = appendWatchReading(watched, { ...before, at: new Date(Date.parse(before.at) + day * 86400_000).toISOString() });
    assert.equal(watched.readings.length, 30);
  });
  it("rejects stale or incomplete token responses before they replace a baseline", () => {
    const token = { mint, generatedAt: before.at, exitPools: before.pools, stale: false } as TokenVerdict;
    const now = Date.parse(before.at);
    assert.equal(readingFromToken(token, now).pools.length, 2);
    assert.throws(() => readingFromToken({ ...token, stale: true }, now));
    assert.throws(() => readingFromToken(token, now + 16 * 60_000));
    assert.throws(() => readingFromToken({ ...token, exitPools: [] }, now));
  });
  it("validates browser storage and preserves a real zero-volume observation", () => {
    assert.deepEqual(parseWatchlist(JSON.stringify([entry])), [entry]);
    assert.throws(() => parseWatchlist(JSON.stringify([{ ...entry, amountUsd: -1 }])));
    const token = { mint, generatedAt: before.at, stale: false, exitPools: [{ ...pool("a", 100_000), volume24hUsd: 0 }] } as TokenVerdict;
    assert.equal(readingFromToken(token, Date.parse(before.at)).pools[0].volume24hUsd, 0);
  });
});
