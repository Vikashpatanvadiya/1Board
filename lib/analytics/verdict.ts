/**
 * Verdict engine — deterministic scoring from public on-chain data.
 *
 * Thresholds are intentionally frozen: changing them after ship would make
 * old report cards inconsistent with the current score for the same token.
 *
 * All formulas are reproduced verbatim on the /survival methodology page.
 *
 * Hard rule: no LLM calls. All text comes from templates with real numbers.
 */

import type {
  ConcentrationScore,
  DeployerHistory,
  SurvivalScore,
  TokenVerdict,
  Verdict,
  WashFlags,
} from "@/lib/types/terminal";

// ─────────────────────────── helpers ───────────────────────────

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n));
}

// ─────────────────────────── 7.1 Survival Score ───────────────────────────

export function computeSurvivalScore(input: {
  liquidityRetention: number | null;
  holderGrowthNorm: number | null;
  ageFactor: number | null;
  volumeRetention: number | null;
  ageMinutes: number;
}): SurvivalScore {
  const { liquidityRetention, holderGrowthNorm, ageFactor, volumeRetention, ageMinutes } = input;

  const reasons: string[] = [];

  // Pool must be at least 24h old before scoring begins.
  // Guard: if ageMinutes is 0 and we have no liquidityRetention, this token
  // is simply not in the survival cohort registry — that is NOT the same as
  // "pool younger than 24h". Use a distinct status and message.
  if (liquidityRetention === null || ageFactor === null) {
    // We have no pool data at all — not a time issue, a data issue.
    reasons.push(
      ageMinutes === 0
        ? "Token is not in the survival cohort registry. Survival score requires a tracked pool."
        : `Pool age: ${Math.round(ageMinutes / 60)}h. Scoring requires liquidity retention data.`
    );
    return {
      score: null,
      liquidityRetention,
      holderGrowthNorm,
      ageFactor,
      volumeRetention,
      status: "insufficient_data",
      reasons,
    };
  }

  if (ageMinutes < 1_440) {
    const remaining = Math.round((1_440 - ageMinutes) / 60);
    reasons.push(`Pool is ${Math.round(ageMinutes / 60)}h old. Scoring starts at 24h (${remaining}h remaining).`);
    return {
      score: null,
      liquidityRetention,
      holderGrowthNorm,
      ageFactor,
      volumeRetention,
      status: "insufficient_data",
      reasons,
    };
  }

  const components = [
    { value: liquidityRetention, weight: 40 },
    { value: holderGrowthNorm, weight: 25 },
    { value: ageFactor, weight: 20 },
    { value: volumeRetention, weight: 15 },
  ];
  const observed = components.filter((item): item is { value: number; weight: number } => item.value !== null && Number.isFinite(item.value));
  const availableWeight = observed.reduce((sum, item) => sum + item.weight, 0);
  const score = Math.round(observed.reduce((sum, item) => sum + item.weight * clamp01(item.value), 0) / availableWeight * 100);
  reasons.push(`Observed-input score; coverage ${availableWeight}/100 weight. Missing inputs add no points and are excluded from the denominator.`);
  if (holderGrowthNorm === null) reasons.push("Holder growth unavailable; excluded.");
  if (volumeRetention === null) reasons.push("Volume retention unavailable; excluded.");

  // Reason generation
  const retPct = Math.round(liquidityRetention * 100);
  const ageDays = Math.round((ageFactor * 30 * 10)) / 10;
  reasons.push(`Retained ${retPct}% of initial liquidity.`);
  reasons.push(`Pool age factor: ${ageDays} days (max 30d).`);

  if (holderGrowthNorm !== null) {
    reasons.push(`Holder growth ratio: ${(holderGrowthNorm * 100).toFixed(0)}%.`);
  }
  if (volumeRetention !== null) {
    reasons.push(`Volume retention (last 7d vs first 7d): ${(volumeRetention * 100).toFixed(0)}%.`);
  }

  return {
    score,
    liquidityRetention,
    holderGrowthNorm,
    ageFactor,
    volumeRetention,
    status: "scored",
    reasons: reasons.slice(0, 5),
  };
}

// ─────────────────────────── 7.2 Concentration risk ───────────────────────────

export function computeConcentrationRisk(top10: number | null): ConcentrationScore["risk"] {
  if (top10 === null) return "unknown";
  if (top10 < 0.25) return "low";
  if (top10 < 0.50) return "medium";
  return "high";
}

// ─────────────────────────── 7.3 Deployer trust ───────────────────────────

export function computeTrustRatio(survivors: number, classified: number): number | null {
  if (classified < 3) return null;
  return survivors / classified;
}

// ─────────────────────────── 7.4 Verdict ───────────────────────────
//
// Design principle: missing data is NEVER evidence of risk.
//
// Rules:
//   insufficient_data  — any required input is null; cannot assess
//   avoid              — CONFIRMED hard red-flag present
//   watch              — survival scored, no red flags, below survivor threshold
//   survivor           — all gates passed
//   risky              — only when survival IS scored below 40 AND no other state applies
//
// "medium" concentration alone does NOT trigger avoid or risky.
// concentration.risk is a display label; only the raw top10Pct threshold matters.

export function computeVerdict(v: {
  survival: SurvivalScore;
  concentration: ConcentrationScore;
  deployer: DeployerHistory;
}): Verdict {
  const S = v.survival.score;        // null when survival could not be computed
  const C = v.concentration.top10Pct; // null when holder data unavailable
  const D = v.deployer.trustRatio;   // null when fewer than 3 classified launches

  // ── Insufficient data gate (must come FIRST) ──
  // If survival could not be scored AND we have no confirmed red flags,
  // the honest answer is "unknown" — not a negative verdict.
  if (v.survival.status === "insufficient_data") {
    // Only override to "avoid" if there is a *confirmed* hard red flag
    // that does not require survival data:
    //   • deployer confirmed rugged (trust ratio < 0.20 with ≥3 classified launches)
    //   • concentration confirmed extremely high (>80%) — far above "medium"
    if (D !== null && D < 0.20) return "avoid";
    if (C !== null && C > 0.80) return "avoid";
    // No confirmed red flags — insufficient data
    return "unknown";
  }

  // ── S is now guaranteed non-null (status === "scored") ──

  // Hard vetoes — confirmed red flags
  if (S! < 20) return "avoid";
  if (C !== null && C > 0.70) return "avoid";
  if (D !== null && D < 0.20) return "avoid";

  // Survivor gate — all three signals must be confirmed positive
  if (S! >= 60 && C !== null && C < 0.35 && (v.survival.liquidityRetention ?? 0) >= 0.8 && (D === null || D > 0.40)) {
    return "survivor";
  }

  if (S! >= 40) return "watch";
  return "risky";
}

// ─────────────────────────── 7.5 Rank score ───────────────────────────

export function computeRankScore(v: Pick<TokenVerdict, "survival" | "concentration" | "deployer">): number | null {
  const signals = [
    { value: v.survival.score, weight: 0.5 },
    { value: v.concentration.top10Pct === null ? null : (1 - v.concentration.top10Pct) * 100, weight: 0.3 },
    { value: v.deployer.trustRatio === null ? null : v.deployer.trustRatio * 100, weight: 0.2 },
  ].filter((item): item is { value: number; weight: number } => item.value !== null);
  if (!signals.length) return null;
  return signals.reduce((sum, item) => sum + item.value * item.weight, 0) / signals.reduce((sum, item) => sum + item.weight, 0);
}

// ─────────────────────────── 7.6 Headlines ───────────────────────────

export const HEADLINES: Record<Verdict, string> = {
  survivor: "Observed liquidity retention and concentration meet the screen. Deployer provenance may be unavailable.",
  watch: "Liquidity and activity look reasonable for its age. Keep monitoring.",
  risky: "Survival score is below threshold or concentration is elevated.",
  avoid: "Confirmed red flag: high concentration, collapsed liquidity, or a deployer with a rugged history.",
  unknown: "Insufficient data to issue a verdict. This is not a warning — it means we cannot yet assess this token.",
};

// ─────────────────────────── 7.8 Wash-trade heuristic ───────────────────────────

export function computeWashFlags(input: {
  volume24h: number | null;
  liquidity: number | null;
  volume7dAvg: number | null;
  holderCount: number | null;
  holderCountPrev: number | null;
  marketCap: number | null;
}): WashFlags {
  const { volume24h, liquidity, volume7dAvg, holderCount, holderCountPrev, marketCap } = input;
  const details: string[] = [];

  const volumeOverLiquidity =
    volume24h !== null &&
    liquidity !== null &&
    liquidity > 0 &&
    volume24h / liquidity > 20;
  if (volumeOverLiquidity) {
    details.push(
      `24h volume ($${fmtCompact(volume24h!)}) is ${(volume24h! / liquidity!).toFixed(0)}× liquidity ($${fmtCompact(liquidity!)}) — heuristic flag.`
    );
  }

  const holderFlat =
    holderCount !== null && holderCountPrev !== null && holderCount <= holderCountPrev;
  const volumeSpike =
    volume24h !== null &&
    volume7dAvg !== null &&
    volume7dAvg > 0 &&
    volume24h / volume7dAvg > 5 &&
    holderFlat;
  if (volumeSpike) {
    details.push(
      `Volume spike: 24h volume is ${(volume24h! / volume7dAvg!).toFixed(1)}× the 7-day average while holder count is flat — heuristic flag.`
    );
  }

  const volumeToMcap =
    volume24h !== null &&
    marketCap !== null &&
    marketCap > 0 &&
    volume24h / marketCap > 3;
  if (volumeToMcap) {
    details.push(
      `Volume/market cap ratio: ${(volume24h! / marketCap!).toFixed(1)} (above 3.0 threshold) — heuristic flag.`
    );
  }

  return { volumeOverLiquidity, volumeSpike, volumeToMcap, details };
}

function fmtCompact(n: number): string {
  if (n >= 1e9) return (n / 1e9).toFixed(1) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return n.toFixed(0);
}
