/**
 * Treasury risk scoring.
 *
 * Built only from data CoinGecko reports — units held, aggregate cost basis and
 * spot price — so no figure here depends on a source the app cannot cite.
 *
 * The question it answers: how far can the asset fall before this position goes
 * underwater, and if it already has, by how much?
 */
import type { Entity, Holding } from "./types";

export interface RiskResult {
  /** 0–100. 100 = large cushion above break-even, 0 = deeply underwater. */
  riskScore: number;
  scoreLabel: string;
  scoreColor: "positive" | "gold" | "negative";
  /**
   * Percent the asset can fall before the position goes underwater.
   * null once the position is already below cost — at that point the
   * meaningful figure is `recoveryNeededPct`, not a negative "buffer".
   */
  drawdownBufferPct: number | null;
  /**
   * Percent the asset must rise to get back to break-even.
   * null while the position is still above cost.
   */
  recoveryNeededPct: number | null;
  /** Blended break-even price across holdings that have a cost basis. */
  breakEvenPrice: number | null;
  /** Current blended spot across the same holdings. */
  spotPrice: number | null;
  /** True when no holding has a cost basis on file. */
  unknown: boolean;
}

const UNKNOWN: RiskResult = {
  riskScore: 0,
  scoreLabel: "Cost basis unknown",
  scoreColor: "gold",
  drawdownBufferPct: null,
  recoveryNeededPct: null,
  breakEvenPrice: null,
  spotPrice: null,
  unknown: true,
};

/** Risk for one holding. */
export function holdingRisk(holding: Holding): RiskResult {
  if (holding.costBasis === null || holding.breakEvenPrice === null) return UNKNOWN;
  return fromPrices(holding.breakEvenPrice, holding.price);
}

/**
 * Risk for an entity, blending every holding that has a cost basis.
 *
 * The blend is value-weighted, so a company's dominant position drives its
 * score rather than a small legacy holding.
 */
export function computeRisk(entity: Entity): RiskResult {
  const priced = entity.holdings.filter(
    (h) => h.costBasis !== null && h.breakEvenPrice !== null && h.amount > 0
  );
  if (priced.length === 0) return UNKNOWN;

  const totalCost = priced.reduce((a, h) => a + (h.costBasis ?? 0), 0);
  const totalValue = priced.reduce((a, h) => a + h.value, 0);
  if (totalCost <= 0 || totalValue <= 0) return UNKNOWN;

  // Expressed as a ratio so it works across holdings in different assets.
  return fromRatio(totalValue / totalCost);
}

function fromPrices(breakEven: number, spot: number): RiskResult {
  const result = fromRatio(spot / breakEven);
  return { ...result, breakEvenPrice: breakEven, spotPrice: spot };
}

/** `ratio` is market value over cost basis. 1.0 is exactly break-even. */
function fromRatio(ratio: number): RiskResult {
  const underwater = ratio < 1;

  // Above cost: how far spot can fall before touching break-even.
  // Below cost: how far it must rise to get back. These are different
  // questions and a single signed number conflates them — a position needing
  // a 267% recovery is not a "-267% buffer".
  const drawdownBufferPct = underwater ? null : (1 - 1 / ratio) * 100;
  const recoveryNeededPct = underwater ? (1 / ratio - 1) * 100 : null;

  // Score the cushion on 0–100: break-even is 50, a 50% cushion is 100, and
  // anything needing a 50%+ recovery floors at 0.
  const signed = underwater ? -(recoveryNeededPct ?? 0) : drawdownBufferPct ?? 0;
  const riskScore = Math.max(0, Math.min(100, 50 + signed));

  let scoreLabel: string;
  let scoreColor: RiskResult["scoreColor"];
  if (!underwater && (drawdownBufferPct ?? 0) >= 25) {
    scoreLabel = "Comfortable";
    scoreColor = "positive";
  } else if (!underwater) {
    scoreLabel = "Thin cushion";
    scoreColor = "gold";
  } else if ((recoveryNeededPct ?? 0) <= 50) {
    scoreLabel = "Underwater";
    scoreColor = "negative";
  } else {
    scoreLabel = "Deeply underwater";
    scoreColor = "negative";
  }

  return {
    riskScore,
    scoreLabel,
    scoreColor,
    drawdownBufferPct,
    recoveryNeededPct,
    breakEvenPrice: null,
    spotPrice: null,
    unknown: false,
  };
}

/** Short phrase for the headline figure, whichever side of cost it is on. */
export function riskHeadline(risk: RiskResult): { value: string; caption: string } {
  if (risk.unknown) return { value: "—", caption: "no cost basis on file" };
  if (risk.recoveryNeededPct !== null) {
    return {
      value: `+${Math.round(risk.recoveryNeededPct)}%`,
      caption: "needed to break even",
    };
  }
  return {
    value: `-${Math.round(risk.drawdownBufferPct ?? 0)}%`,
    caption: "cushion before underwater",
  };
}

export function bufferLabel(risk: RiskResult): string {
  if (risk.unknown) return "Unknown";
  if (risk.recoveryNeededPct !== null) {
    const r = risk.recoveryNeededPct;
    if (r >= 100) return "Needs to more than double";
    if (r >= 50) return "Far below cost";
    return "Below cost";
  }
  const pct = risk.drawdownBufferPct ?? 0;
  if (pct >= 50) return "Very large cushion";
  if (pct >= 25) return "Large cushion";
  if (pct >= 10) return "Moderate cushion";
  return "Thin cushion";
}
