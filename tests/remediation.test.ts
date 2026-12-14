import { it } from "node:test";
import { strict as assert } from "node:assert";
import { isSolanaAddress } from "../lib/validation";
import { validateUpstream } from "../lib/coingecko/validate";
import { captureSources, recordSource } from "../lib/coingecko/provenance";
import { computeRankScore, computeSurvivalScore, computeVerdict } from "../lib/analytics/verdict";
import { matchesMemo } from "../lib/onchain/verify-memo";
import type { ConcentrationScore, DeployerHistory } from "../lib/types/terminal";
import { collectPoolPages } from "../lib/coingecko/paginate-pools";
import type { CgPool } from "../lib/coingecko/types";

it("checks decoded public-key length without folding case", () => {
  assert.equal(isSolanaAddress("So11111111111111111111111111111111111111112"), true);
  assert.equal(isSolanaAddress("z".repeat(44)), false);
});
it("rejects malformed pool and market arithmetic inputs", () => {
  assert.throws(() => validateUpstream("/coins/markets", [{ id: "a", current_price: "bad" }]));
  assert.throws(() => validateUpstream("/onchain/networks/solana/tokens/a/pools", { data: [{ attributes: { address: "a", reserve_in_usd: null } }] }));
  assert.throws(() => validateUpstream("/coins/a/ohlc", [[100, 1, 2, NaN, 1]]));
  validateUpstream("/coins/a/ohlc", [[100, 0, 0, 0, 0]]);
});
it("isolates provenance between concurrent requests and preserves old source time", async () => {
  const at = "2026-12-01T00:00:00Z";
  const [first, second] = await Promise.all([
    captureSources(async () => { await Promise.resolve(); recordSource({ endpoint: "first", fetchedAt: at, cached: true, stale: true }); }),
    captureSources(async () => recordSource({ endpoint: "second", fetchedAt: at, cached: false, stale: false })),
  ]);
  assert.equal(first.reads.length, 1); assert.equal(first.reads[0].stale, true);
  assert.equal(first.reads[0].fetchedAt, at); assert.equal(second.reads[0].endpoint, "second");
});
it("missing signals neither earn ranking points nor block an observed retention screen", () => {
  const concentration: ConcentrationScore = { top10Pct: null, top50Pct: null, lpWalletPct: null, holderCount: null, risk: "unknown" };
  const deployer: DeployerHistory = { address: null, priorLaunches: 0, survivors: 0, deadWithin7d: 0, unverified: 0, trustRatio: null, status: "unknown", reason: "Unavailable" };
  const unknown = computeSurvivalScore({ liquidityRetention: null, holderGrowthNorm: null, ageFactor: null, volumeRetention: null, ageMinutes: 0 });
  assert.equal(computeRankScore({ survival: unknown, concentration, deployer }), null);
  const survival = computeSurvivalScore({ liquidityRetention: 1, ageFactor: 1, holderGrowthNorm: null, volumeRetention: null, ageMinutes: 50000 });
  assert.equal(computeVerdict({ survival, concentration: { ...concentration, top10Pct: 0.2 }, deployer }), "survivor");
});
it("proof verification requires exact week and hash content", () => {
  const text = JSON.stringify({ week: "2026-W50", hash: "abc", timestamp: 100 });
  assert.equal(matchesMemo(text, "2026-W50", "abc"), true);
  assert.equal(matchesMemo(text, "2026-W49", "abc"), false);
  assert.equal(matchesMemo(text, "2026-W50", "other"), false);
});

it("pool paging distinguishes complete, capped, partial and first-page failure", async () => {
  const rows = Array.from({ length: 20 }, (_, index) => ({ attributes: { address: String(index) } } as CgPool));
  const capped = await collectPoolPages(1, async () => ({ data: rows }));
  assert.equal(capped.coverage.reason, "page_limit"); assert.equal(capped.coverage.complete, false);
  const partial = await collectPoolPages(3, async page => { if (page === 2) throw new Error("429"); return { data: rows }; });
  assert.equal(partial.data.length, 20); assert.equal(partial.coverage.reason, "upstream_failure");
  const complete = await collectPoolPages(3, async page => ({ data: page === 1 ? rows : [] }));
  assert.equal(complete.coverage.complete, true);
  await assert.rejects(collectPoolPages(3, async () => { throw new Error("503"); }));
});
