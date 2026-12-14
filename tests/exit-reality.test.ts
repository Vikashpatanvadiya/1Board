import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { assessExitReality, selectBestScreenedPool } from "../lib/analytics/exit-reality";

describe("Exit Reality capacity screen", () => {
  it("treats missing reserve or volume as unknown, not safe", () => {
    assert.equal(assessExitReality(500, null, 10_000).condition, "unavailable");
    assert.equal(assessExitReality(500, 100_000, null).condition, "unavailable");
    assert.equal(assessExitReality(0, 100_000, 10_000).condition, "unavailable");
  });

  it("calls out zero observed turnover even with deep reserves", () => {
    const result = assessExitReality(100, 100_000, 0);
    assert.equal(result.condition, "no_trading");
    assert.equal(result.turnoverSharePct, null);
  });

  it("uses the weaker of reserve and volume capacity", () => {
    assert.equal(assessExitReality(500, 100_000, 200).condition, "stressed");
    assert.equal(assessExitReality(500, 10_000, 10_000).condition, "thin");
    assert.equal(assessExitReality(500, 100_000, 10_000).condition, "within_observed_range");
  });

  it("selects capacity across venues rather than largest reserves", () => {
    const best = selectBestScreenedPool([
      { address: "deep-no-trades", dex: "a", reserveUsd: 1_000_000, volume24hUsd: 0 },
      { address: "large-thin", dex: "b", reserveUsd: 500_000, volume24hUsd: 1_000 },
      { address: "balanced", dex: "c", reserveUsd: 50_000, volume24hUsd: 40_000 },
    ]);
    assert.equal(best?.address, "balanced");
    assert.equal(best?.screenedCapacityUsd, 1_000);
  });
});
