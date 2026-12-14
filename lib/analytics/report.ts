/**
 * Report card generator.
 *
 * Deterministic — same input always gives the same output.
 * X thread tweets are each under 280 characters.
 * Hard rule: no LLM calls. All text from templates with real numbers.
 */
import type { TokenVerdict } from "@/lib/types/terminal";

function fmtCompact(n: number | null): string {
  if (!n) return "N/A";
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}

function fmtPct(n: number | null): string {
  if (n === null) return "N/A";
  return `${(n * 100).toFixed(0)}%`;
}

function fmtScore(n: number | null): string {
  return n !== null ? `${n}/100` : "accruing";
}

export interface ReportData {
  verdict: TokenVerdict;
  generatedAt: string;
  xThread: string[];
  summaryLines: string[];
}

export function buildReport(verdict: TokenVerdict): ReportData {
  const name = verdict.name ?? verdict.symbol ?? verdict.mint.slice(0, 10);
  const symbol = verdict.symbol ? `$${verdict.symbol}` : "";
  const generatedAt = new Date().toISOString();
  const dateStr = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const url = `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://solana-terminal.vercel.app"}/token/${verdict.mint}`;

  // ── X thread (4 tweets, each ≤ 280 chars) ──
  const tweet1 = [
    `${name} ${symbol} — Solana Long-Tail Terminal`,
    `Verdict: ${verdict.verdict.toUpperCase()} · Score: ${fmtScore(verdict.survival.score)}`,
    `Liquidity: ${fmtCompact(verdict.liquidityUsd)} · Retention: ${fmtPct(verdict.survival.liquidityRetention)}`,
    `${verdict.headline}`,
  ].join("\n").slice(0, 280);

  const tweet2 = [
    `Survival breakdown:`,
    `  Score: ${fmtScore(verdict.survival.score)}`,
    `  Liq retention: ${fmtPct(verdict.survival.liquidityRetention)}`,
    `  Holder growth: ${fmtPct(verdict.survival.holderGrowthNorm)}`,
    `  Age factor: ${fmtPct(verdict.survival.ageFactor)}`,
  ].join("\n").slice(0, 280);

  const tweet3 = [
    `Risk signals:`,
    `  Top 10 wallets: ${verdict.concentration.top10Pct !== null ? fmtPct(verdict.concentration.top10Pct) : "N/A"} (${verdict.concentration.risk} risk)`,
    verdict.deployer.status !== "unknown"
      ? `  Deployer: ${verdict.deployer.priorLaunches} prior launches, ${verdict.deployer.deadWithin7d} dead, ${verdict.deployer.survivors} survivors`
      : `  Deployer: data unavailable`,
    verdict.washFlags?.details.length
      ? `  ⚠ ${verdict.washFlags.details.length} heuristic flag(s)`
      : `  No wash-trade flags`,
  ].join("\n").slice(0, 280);

  const tweet4 = [
    `Full analysis + methodology:`,
    url,
    ``,
    `Data: @coingecko · Score deterministic from public data · Not financial advice`,
  ].join("\n").slice(0, 280);

  // ── Summary lines (for the report card PDF/PNG area) ──
  const summaryLines = [
    `Token: ${name}${symbol ? ` (${symbol})` : ""}`,
    `Mint: ${verdict.mint}`,
    `Generated: ${dateStr}`,
    ``,
    `Verdict: ${verdict.verdict.toUpperCase()}`,
    verdict.headline,
    ``,
    `Survival Score: ${fmtScore(verdict.survival.score)}`,
    `  Liquidity retention: ${fmtPct(verdict.survival.liquidityRetention)}`,
    verdict.survival.holderGrowthNorm !== null
      ? `  Holder growth: ${fmtPct(verdict.survival.holderGrowthNorm)}`
      : `  Holder growth: not available`,
    `  Age factor: ${fmtPct(verdict.survival.ageFactor)}`,
    ``,
    `Concentration: ${verdict.concentration.risk} risk`,
    verdict.concentration.top10Pct !== null
      ? `  Top 10 wallets hold ${fmtPct(verdict.concentration.top10Pct)} of supply`
      : `  Concentration data not available`,
    ``,
    `Deployer: ${verdict.deployer.reason}`,
    ``,
    `Sources: ${verdict.sources.join(", ")}`,
    `Powered by CoinGecko API · Not financial advice`,
  ];

  return { verdict, generatedAt, xThread: [tweet1, tweet2, tweet3, tweet4], summaryLines };
}
