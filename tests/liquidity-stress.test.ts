import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { simulateLiquidityStress } from "../lib/analytics/liquidity-stress";

const pools = [
  { address: "a", dex: "first", reserveUsd: 100_000, volume24hUsd: 4_000 },
  { address: "b", dex: "second", reserveUsd: 40_000, volume24hUsd: 100_000 },
];
const baseline = { reserveDropPct: 0, volumeDropPct: 0, excludedDex: null };

describe("Liquidity stress scenarios", () => {
  it("changes venue when turnover declines and never sums capacity", () => {
    const result = simulateLiquidityStress(pools, 900, { ...baseline, volumeDropPct: 50 });
    assert.equal(result.baseline?.address, "a");
    assert.equal(result.best?.address, "b");
    assert.equal(result.capacityUsd, 800);
    assert.equal(result.passes, false);
  });
  it("removes all pools belonging to the excluded DEX", () => {
    const result = simulateLiquidityStress(pools, 800, { ...baseline, excludedDex: "first" });
    assert.equal(result.best?.address, "b");
    assert.equal(result.passes, true);
    assert.equal(result.excludedPools, 1);
  });
  it("reports no remaining capacity after a complete loss", () => {
    const result = simulateLiquidityStress(pools, 1, { ...baseline, reserveDropPct: 100 });
    assert.equal(result.capacityUsd, 0);
    assert.equal(result.passes, false);
    assert.equal(result.capacityLossPct, 100);
  });
  it("deduplicates pools and excludes incomplete evidence", () => {
    const result = simulateLiquidityStress([...pools, pools[0], { address: "unknown", dex: null, reserveUsd: 1e9, volume24hUsd: null }], 500, baseline);
    assert.equal(result.observedPools, 3);
    assert.equal(result.knownPools, 2);
    assert.equal(result.unknownPools, 1);
    assert.equal(result.passingPools, 2);
    assert.equal(result.reserveDropLimitPct, 75);
    assert.equal(result.volumeDropLimitPct, 50);
  });
  it("rejects invalid inputs and cannot improve capacity under uniform loss", () => {
    assert.throws(() => simulateLiquidityStress(pools, NaN, baseline), RangeError);
    assert.throws(() => simulateLiquidityStress(pools, 10, { ...baseline, volumeDropPct: 101 }), RangeError);
    let previous = Infinity;
    for (const drop of [0, 25, 50, 75, 100]) {
      const result = simulateLiquidityStress(pools, 500, { ...baseline, reserveDropPct: drop, volumeDropPct: drop });
      assert.ok(result.capacityUsd <= previous);
      previous = result.capacityUsd;
    }
  });
});
