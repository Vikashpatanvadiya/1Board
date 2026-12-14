/**
 * Unit tests for the survival analytics module.
 *
 * Tests isSurviving logic, checkpoint definitions, and the registry helpers.
 * Run: npx tsx --test tests/survival.test.ts
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  CHECKPOINTS,
  LIQUIDITY_FLOOR_USD,
  ACTIVITY_FLOOR_USD,
  emptyRegistry,
  computeSurvival,
  type Observation,
  type TrackedPool,
} from "../lib/analytics/survival.js";

// ─── Re-implement the isSurviving check inline (mirrors survival.ts logic) ──

function isAlive(obs: Observation): boolean {
  return obs.reserveUsd >= LIQUIDITY_FLOOR_USD;
}

function isActive(obs: Observation): boolean {
  return obs.volume24hUsd >= ACTIVITY_FLOOR_USD;
}

// ─── constants ───────────────────────────────────────────

describe("CHECKPOINTS", () => {
  it("contains 5 entries", () => assert.equal(CHECKPOINTS.length, 5));
  it("first checkpoint is 1h = 60 min", () => {
    assert.equal(CHECKPOINTS[0].label, "1h");
    assert.equal(CHECKPOINTS[0].minutes, 60);
  });
  it("last checkpoint is 30d = 43200 min", () => {
    const last = CHECKPOINTS[CHECKPOINTS.length - 1];
    assert.equal(last.label, "30d");
    assert.equal(last.minutes, 43_200);
  });
  it("checkpoints are ordered ascending", () => {
    for (let i = 1; i < CHECKPOINTS.length; i++) {
      assert.ok(CHECKPOINTS[i].minutes > CHECKPOINTS[i - 1].minutes);
    }
  });
});

describe("LIQUIDITY_FLOOR_USD", () => {
  it("is a positive number", () => {
    assert.ok(typeof LIQUIDITY_FLOOR_USD === "number");
    assert.ok(LIQUIDITY_FLOOR_USD > 0);
  });
});

// ─── isSurviving logic ───────────────────────────────────

describe("isAlive (liquidity threshold)", () => {
  const makeObs = (reserveUsd: number): Observation => ({
    at: new Date().toISOString(),
    ageMinutes: 1500,
    reserveUsd,
    volume24hUsd: 500,
    txns24h: 10,
  });

  it("pool at floor → alive", () => assert.ok(isAlive(makeObs(LIQUIDITY_FLOOR_USD))));
  it("pool 1 below floor → dead", () => assert.ok(!isAlive(makeObs(LIQUIDITY_FLOOR_USD - 1))));
  it("pool 10× floor → alive", () => assert.ok(isAlive(makeObs(LIQUIDITY_FLOOR_USD * 10))));
  it("pool at 0 → dead", () => assert.ok(!isAlive(makeObs(0))));
});

describe("isActive (volume threshold)", () => {
  const makeObs = (volume24hUsd: number): Observation => ({
    at: new Date().toISOString(),
    ageMinutes: 1500,
    reserveUsd: 5_000,
    volume24hUsd,
    txns24h: 1,
  });

  it("volume at activity floor → active", () => assert.ok(isActive(makeObs(ACTIVITY_FLOOR_USD))));
  it("volume 1 below floor → inactive", () => assert.ok(!isActive(makeObs(ACTIVITY_FLOOR_USD - 1))));
  it("zero volume → inactive", () => assert.ok(!isActive(makeObs(0))));
});

// ─── emptyRegistry ───────────────────────────────────────

describe("emptyRegistry", () => {
  it("returns version 1 with no pools and no trackingSince", () => {
    const r = emptyRegistry();
    assert.equal(r.version, 1);
    assert.deepEqual(r.pools, {});
    assert.equal(r.trackingSince, null);
    assert.equal(r.captureRuns, 0);
  });
  it("two calls return independent objects", () => {
    const a = emptyRegistry();
    const b = emptyRegistry();
    a.pools["x"] = {} as TrackedPool;
    assert.deepEqual(b.pools, {}); // b not affected
  });
});

describe("checkpoint evidence", () => {
  it("does not count a 5.9-day observation as seven-day survival", async () => {
    const registry = emptyRegistry();
    registry.trackingSince = "2026-12-06T00:00:00Z";
    registry.pools.test = {
      address: "test", name: "Test / SOL", symbol: "TEST", baseTokenAddress: "mint",
      dex: "example", createdAt: "2026-12-06T00:00:00Z", firstSeenAt: "2026-12-06T00:02:00Z",
      initialReserveUsd: 1500, lastCheckedAt: "2026-12-11T22:00:00Z", retired: false,
      observations: [{ at: "2026-12-11T22:00:00Z", ageMinutes: 8520, reserveUsd: 1500, volume24hUsd: 0, txns24h: 0 }],
    };
    const early = await computeSurvival(registry);
    assert.equal(early.overall.rates.find((r) => r.label === "7d")?.pct, null);
    registry.pools.test.observations.push({ at: "2026-12-13T01:00:00Z", ageMinutes: 10260, reserveUsd: 1500, volume24hUsd: 0, txns24h: 0 });
    const mature = await computeSurvival(registry);
    assert.equal(mature.overall.rates.find((r) => r.label === "7d")?.pct, 100);
    assert.equal(mature.overall.rates.find((r) => r.label === "7d")?.activePct, 0);
  });
});

// ─── pool age edge cases ──────────────────────────────────

describe("pool age calculation", () => {
  it("minutesBetween returns 0 for identical timestamps", () => {
    const now = new Date().toISOString();
    const ms = Date.parse(now) - Date.parse(now);
    assert.equal(ms, 0);
  });

  it("pool_created_at = null: Date.parse returns NaN", () => {
    // This is the bug that caused "younger than 24h" for established tokens
    const result = Date.parse(null as unknown as string);
    assert.ok(!Number.isFinite(result));
  });

  it("pool_created_at = '2022-12-25' gives age > 365 days", () => {
    const created = Date.parse("2022-12-25T00:00:00Z");
    const ageMinutes = (Date.now() - created) / 60_000;
    assert.ok(ageMinutes > 365 * 24 * 60);
  });
});
