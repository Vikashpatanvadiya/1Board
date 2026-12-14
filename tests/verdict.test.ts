/**
 * Unit tests for the verdict engine.
 *
 * Uses Node's built-in test runner (node:test) — zero extra dependencies.
 * Run: npx tsx --test tests/verdict.test.ts
 *
 * Covers every branch in computeVerdict, computeSurvivalScore,
 * computeConcentrationRisk, computeTrustRatio, and fmtPct.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  computeSurvivalScore,
  computeConcentrationRisk,
  computeTrustRatio,
  computeVerdict,
} from "../lib/analytics/verdict.js";
import { fmtPct } from "../lib/format.js";
import type { ConcentrationScore, DeployerHistory } from "../lib/types/terminal.js";

// ─── helpers ────────────────────────────────────────────────

function unknownConcentration(): ConcentrationScore {
  return { top10Pct: null, top50Pct: null, lpWalletPct: null, holderCount: null, risk: "unknown" };
}

function unknownDeployer(): DeployerHistory {
  return {
    address: null, priorLaunches: 0, survivors: 0, deadWithin7d: 0,
    unverified: 0, trustRatio: null, status: "unknown",
    reason: "No data",
  };
}

// ─── computeSurvivalScore ──────────────────────────────────

describe("computeSurvivalScore", () => {
  it("returns insufficient_data when liquidityRetention is null", () => {
    const s = computeSurvivalScore({
      liquidityRetention: null, holderGrowthNorm: null,
      ageFactor: 0.5, volumeRetention: null, ageMinutes: 2000,
    });
    assert.equal(s.status, "insufficient_data");
    assert.equal(s.score, null);
    // Must NOT say "younger than 24 hours"
    assert.ok(!s.reasons.some(r => r.includes("younger than 24")));
  });

  it("returns insufficient_data with 'not in registry' message when ageMinutes=0", () => {
    const s = computeSurvivalScore({
      liquidityRetention: null, holderGrowthNorm: null,
      ageFactor: null, volumeRetention: null, ageMinutes: 0,
    });
    assert.equal(s.status, "insufficient_data");
    assert.ok(s.reasons[0].includes("not in") || s.reasons[0].includes("registry") || s.reasons[0].includes("Survival score requires"));
  });

  it("pool_created_at null → never 'younger than 24 hours'", () => {
    // Simulate: pool_created_at was null, so ageMinutes=0, liquidityRetention=null
    const s = computeSurvivalScore({
      liquidityRetention: null, holderGrowthNorm: null,
      ageFactor: null, volumeRetention: null, ageMinutes: 0,
    });
    assert.ok(!s.reasons.join(" ").includes("younger than 24"));
  });

  it("returns insufficient_data for pool < 24h old with real retention", () => {
    const s = computeSurvivalScore({
      liquidityRetention: 0.9, holderGrowthNorm: null,
      ageFactor: 0.02, volumeRetention: null, ageMinutes: 300, // 5h
    });
    assert.equal(s.status, "insufficient_data");
    assert.ok(s.reasons[0].includes("5h") || s.reasons[0].includes("24h"));
  });

  it("scores correctly: full retention, full age → near 100", () => {
    const s = computeSurvivalScore({
      liquidityRetention: 1.0, holderGrowthNorm: 1.0,
      ageFactor: 1.0, volumeRetention: 1.0, ageMinutes: 50_000,
    });
    assert.equal(s.status, "scored");
    assert.equal(s.score, 100);
  });

  it("scores correctly: zero retention with missing optional signals uses observed weights only", () => {
    // Only 40 retention + 20 age weight are observed: 100 * 20/60 = 33.
    const s = computeSurvivalScore({
      liquidityRetention: 0, holderGrowthNorm: null,
      ageFactor: 1.0, volumeRetention: null, ageMinutes: 50_000,
    });
    assert.equal(s.status, "scored");
    assert.equal(s.score, 33);
  });

  it("boundary: ageMinutes exactly 1440 (24h) is old enough to score", () => {
    const s = computeSurvivalScore({
      liquidityRetention: 0.5, holderGrowthNorm: null,
      ageFactor: 1 / 30, volumeRetention: null, ageMinutes: 1440,
    });
    assert.equal(s.status, "scored");
  });
});

// ─── computeConcentrationRisk ─────────────────────────────

describe("computeConcentrationRisk", () => {
  it("null → unknown", () => assert.equal(computeConcentrationRisk(null), "unknown"));
  it("0.10 → low", () => assert.equal(computeConcentrationRisk(0.10), "low"));
  it("0.249 → low (boundary)", () => assert.equal(computeConcentrationRisk(0.249), "low"));
  it("0.25 → medium", () => assert.equal(computeConcentrationRisk(0.25), "medium"));
  it("0.499 → medium", () => assert.equal(computeConcentrationRisk(0.499), "medium"));
  it("0.50 → high", () => assert.equal(computeConcentrationRisk(0.50), "high"));
  it("0.95 → high", () => assert.equal(computeConcentrationRisk(0.95), "high"));
});

// ─── computeTrustRatio ────────────────────────────────────

describe("computeTrustRatio", () => {
  it("null when classified < 3", () => assert.equal(computeTrustRatio(1, 2), null));
  it("null when classified = 0", () => assert.equal(computeTrustRatio(0, 0), null));
  it("0 when 0 survivors out of 3", () => assert.equal(computeTrustRatio(0, 3), 0));
  it("1 when all 3 survived", () => assert.equal(computeTrustRatio(3, 3), 1));
  it("0.5 for 5 of 10", () => assert.equal(computeTrustRatio(5, 10), 0.5));
});

// ─── computeVerdict ───────────────────────────────────────

describe("computeVerdict — missing data is never evidence of risk", () => {
  it("BONK-like: insufficient_data + medium concentration → unknown (not risky)", () => {
    const survival = computeSurvivalScore({
      liquidityRetention: null, holderGrowthNorm: null,
      ageFactor: null, volumeRetention: null, ageMinutes: 0,
    });
    const concentration: ConcentrationScore = {
      top10Pct: 0.20, top50Pct: 0.40, lpWalletPct: null,
      holderCount: 1_000_000, risk: "medium",
    };
    const v = computeVerdict({ survival, concentration, deployer: unknownDeployer() });
    assert.equal(v, "unknown");
  });

  it("insufficient_data + null concentration → unknown", () => {
    const survival = computeSurvivalScore({
      liquidityRetention: null, holderGrowthNorm: null,
      ageFactor: null, volumeRetention: null, ageMinutes: 0,
    });
    const v = computeVerdict({ survival, concentration: unknownConcentration(), deployer: unknownDeployer() });
    assert.equal(v, "unknown");
  });

  it("insufficient_data + deployer trustRatio < 0.20 → avoid (confirmed red flag)", () => {
    const survival = computeSurvivalScore({
      liquidityRetention: null, holderGrowthNorm: null,
      ageFactor: null, volumeRetention: null, ageMinutes: 0,
    });
    const deployer: DeployerHistory = {
      ...unknownDeployer(),
      trustRatio: 0.10,
      status: "known",
      reason: "7 of 8 prior launches died",
    };
    const v = computeVerdict({ survival, concentration: unknownConcentration(), deployer });
    assert.equal(v, "avoid");
  });

  it("insufficient_data + top10 > 80% → avoid (confirmed red flag)", () => {
    const survival = computeSurvivalScore({
      liquidityRetention: null, holderGrowthNorm: null,
      ageFactor: null, volumeRetention: null, ageMinutes: 0,
    });
    const concentration: ConcentrationScore = {
      top10Pct: 0.85, top50Pct: 0.90, lpWalletPct: null, holderCount: 50, risk: "high",
    };
    const v = computeVerdict({ survival, concentration, deployer: unknownDeployer() });
    assert.equal(v, "avoid");
  });

  it("scored S=25 → risky", () => {
    const survival = computeSurvivalScore({
      liquidityRetention: 0.1, holderGrowthNorm: null,
      ageFactor: 0.5, volumeRetention: null, ageMinutes: 20_000,
    });
    const v = computeVerdict({ survival, concentration: unknownConcentration(), deployer: unknownDeployer() });
    assert.equal(v, "risky");
  });

  it("scored S=50 → watch", () => {
    const survival = computeSurvivalScore({
      liquidityRetention: 0.5, holderGrowthNorm: 0.5,
      ageFactor: 0.5, volumeRetention: null, ageMinutes: 20_000,
    });
    assert.ok(survival.score !== null && survival.score >= 40);
    const v = computeVerdict({ survival, concentration: unknownConcentration(), deployer: unknownDeployer() });
    assert.equal(v, "watch");
  });

  it("scored S=100 + low concentration + good deployer → survivor", () => {
    const survival = computeSurvivalScore({
      liquidityRetention: 1.0, holderGrowthNorm: 1.0,
      ageFactor: 1.0, volumeRetention: 1.0, ageMinutes: 50_000,
    });
    const concentration: ConcentrationScore = {
      top10Pct: 0.20, top50Pct: 0.35, lpWalletPct: null, holderCount: 50_000, risk: "low",
    };
    const deployer: DeployerHistory = {
      ...unknownDeployer(), trustRatio: 0.75, status: "known",
      reason: "6 of 8 survived",
    };
    const v = computeVerdict({ survival, concentration, deployer });
    assert.equal(v, "survivor");
  });

  it("scored S=100 but top10 > 70% → avoid (concentration veto)", () => {
    const survival = computeSurvivalScore({
      liquidityRetention: 1.0, holderGrowthNorm: 1.0,
      ageFactor: 1.0, volumeRetention: 1.0, ageMinutes: 50_000,
    });
    const concentration: ConcentrationScore = {
      top10Pct: 0.75, top50Pct: 0.80, lpWalletPct: null, holderCount: 100, risk: "high",
    };
    const v = computeVerdict({ survival, concentration, deployer: unknownDeployer() });
    assert.equal(v, "avoid");
  });
});

// ─── fmtPct — no -0.0% ───────────────────────────────────

describe("fmtPct — negative-zero normalization", () => {
  it("-0 renders as 0.0% (neutral, no sign)", () => assert.equal(fmtPct(-0), "0.0%"));
  it("0 renders as 0.0% (neutral, no sign)", () => assert.equal(fmtPct(0), "0.0%"));
  it("-0.04 renders as 0.0% (rounds to zero at 1dp)", () => assert.equal(fmtPct(-0.04), "0.0%"));
  it("NaN renders as —", () => assert.equal(fmtPct(NaN), "—"));
  it("Infinity renders as —", () => assert.equal(fmtPct(Infinity), "—"));
  it("-Infinity renders as —", () => assert.equal(fmtPct(-Infinity), "—"));
  it("5.3 renders as +5.3%", () => assert.equal(fmtPct(5.3), "+5.3%"));
  it("-2.7 renders as -2.7%", () => assert.equal(fmtPct(-2.7), "-2.7%"));
  it("-0.1337 renders as -0.1% (not zero)", () => assert.equal(fmtPct(-0.1337), "-0.1%"));
});
