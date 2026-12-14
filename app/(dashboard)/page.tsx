"use client";

import { useNarratives, useSurvival, useTreasury, useMarketIntel } from "@/lib/api";
import { StatTile } from "@/components/ui/StatTile";
import { Card, CardTitle } from "@/components/ui/Card";
import { RadarTable } from "@/components/modules/RadarTable";
import { computeRisk } from "@/lib/risk-score";
import { fmtCompact, fmtNum, fmtPct, fmtPrice } from "@/lib/format";

export default function OverviewPage() {
  const survival = useSurvival();
  const narratives = useNarratives();
  const treasury = useTreasury();
  const marketIntel = useMarketIntel();

  const oneHour = survival.data?.overall.rates.find((r) => r.label === "1h");
  const sevenDay = survival.data?.overall.rates.find((r) => r.label === "7d");
  const capturedAt = survival.data?.meta.capturedAt;
  const capturedLabel = capturedAt
    ? new Date(capturedAt).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    : null;
  const solTotals = treasury.data?.meta.coins.find((c) => c.coinId === "solana");

  const survivorsToday = (survival.data?.livePools ?? []).filter(
    (p) => p.status === "alive"
  ).length;

  return (
    <div className="space-y-6">
      {/* ── Hero ── */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Solana Long-Tail Terminal
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-fg-soft">
          Paste any Solana mint above and enter a position size in Exit Reality Lab.
          See which indexed pool has the best reserve and trading capacity for the number,
          then inspect how liquidity is split across venues.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
          <a href="/token/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" className="rounded-lg bg-gold px-4 py-2 text-[#0d0e11] hover:opacity-90">Try Exit Lab with JUP →</a>
          <a href="/token/8z4FKadschYCw1WbKmQ9tJS7BbzJtagCqtipDQBmpump" className="rounded-lg border border-line px-4 py-2 text-fg-soft hover:border-gold hover:text-gold">Compare a pool with no recent trading</a>
        </div>
        {sevenDay?.sampleSize && sevenDay.pct !== null && sevenDay.activePct !== null ? (
          <a href="/field-note" className="mt-5 block max-w-2xl rounded-xl border border-gold/40 bg-gold-muted p-5 hover:border-gold">
            <span className="text-xs font-semibold uppercase tracking-widest text-gold">Latest captured finding · {capturedLabel ?? "cohort snapshot"}</span>
            <span className="mt-2 block text-xl font-semibold leading-snug text-fg">At seven days, {sevenDay.pct}% retained liquidity; {sevenDay.activePct}% still traded.</span>
            <span className="mt-2 block text-sm text-fg-soft">Among {fmtNum(sevenDay.sampleSize)} observed pools. See thresholds, method, and individual evidence →</span>
          </a>
        ) : (
          <a href="/field-note" className="mt-4 inline-flex rounded-lg border border-gold/40 bg-gold-muted px-4 py-2 text-sm font-semibold text-gold hover:underline">Read the field note →</a>
        )}
      </div>

      {/* ── 3 live stat tiles ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatTile
          label="Pools Tracked"
          value={survival.data ? fmtNum(survival.data.meta.poolsTracked) : "—"}
          sub={`${survival.data?.meta.captureRuns ?? 0} collection runs`}
        />
        <StatTile
          label="Alive at 1h"
          value={oneHour?.pct != null ? `${oneHour.pct}%` : "—"}
          sub={oneHour?.sampleSize ? `${fmtNum(oneHour.sampleSize)} pools` : "accruing"}
        />
        <StatTile
          label="Alive at 7d"
          value={sevenDay?.pct != null ? `${sevenDay.pct}%` : "—"}
          sub={sevenDay?.sampleSize ? `${fmtNum(sevenDay.sampleSize)} pools` : "accruing"}
        />
        <StatTile
          label="Survivors in latest sample"
          value={fmtNum(survivorsToday)}
          sub={capturedLabel ? `captured ${capturedLabel}` : "captured cohort"}
        />
        <StatTile
          label="Fear & Greed"
          value={marketIntel.data?.currentFearGreed != null
            ? String(marketIntel.data.currentFearGreed.value) : "—"}
          sub={
            marketIntel.data?.currentFearGreed ? (
              <span className={
                marketIntel.data.currentFearGreed.value <= 40 ? "text-negative" :
                marketIntel.data.currentFearGreed.value >= 60 ? "text-positive" :
                "text-[#eab308]"
              }>
                {marketIntel.data.currentFearGreed.label}
              </span>
            ) : <span className="text-fg-faint">Pro API</span>
          }
        />
      </div>

      {/* ── Main layout: Radar table (wide) + right rail (stats) ── */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        {/* Radar table — takes 3/4 width */}
        <div className="xl:col-span-3 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-fg">Radar — Long-Tail Screener</h2>
            <p className="text-xs text-fg-soft mt-0.5">
              Ranked by survivability score. Click any row to run a full analysis.
              Scores are from the survival cohort registry — no extra API calls.
            </p>
          </div>
          <RadarTable />
        </div>

        {/* Right rail */}
        <div className="space-y-4">
          {/* SOL price */}
          <Card>
            <CardTitle>SOL</CardTitle>
            <div className="text-2xl font-bold text-fg tabular-nums">
              {narratives.data?.meta.solPrice != null
                ? fmtPrice(narratives.data.meta.solPrice) : "—"}
            </div>
            {narratives.data?.meta.solChange24hPct != null && (
              <div className={`text-sm mt-1 ${narratives.data.meta.solChange24hPct >= 0 ? "text-positive" : "text-negative"}`}>
                {fmtPct(narratives.data.meta.solChange24hPct)} 24h
              </div>
            )}
          </Card>

          {/* SOL treasury */}
          {solTotals && (
            <Card>
              <CardTitle>Public Treasury</CardTitle>
              <div className="text-xl font-bold text-fg tabular-nums">
                {fmtCompact(solTotals.totalValueUsd)}
              </div>
              <p className="text-xs text-fg-soft mt-1">
                {fmtNum(Math.round(solTotals.totalHoldings))} SOL across {solTotals.companyCount} companies
              </p>
            </Card>
          )}

          {/* Weekly note */}
          {narratives.data?.note && (
            <Card>
              <CardTitle>This week</CardTitle>
              <p className="text-xs leading-5 text-fg-soft">
                {narratives.data.note.split("\n\n")[0]}
              </p>
              <a href="/narratives" className="mt-3 block text-xs font-semibold text-gold hover:underline">
                Full analysis →
              </a>
            </Card>
          )}

          {/* Quick links */}
          <Card>
            <CardTitle>Modules</CardTitle>
            <div className="space-y-2">
              {[
                { href: "/survival", label: "Launchpad Survival" },
                { href: "/narratives", label: "Narrative Rotation" },
                { href: "/movers", label: "Top Movers" },
                { href: "/market", label: "Market Intel" },
                { href: "/trending", label: "Trending & New" },
                { href: "/treasury", label: "Treasury Risk" },
                { href: "/recap", label: "Daily Recap" },
              ].map(({ href, label }) => (
                <a key={href} href={href} className="flex items-center justify-between text-sm text-fg-soft hover:text-gold transition-colors">
                  {label}
                  <span className="text-fg-faint">→</span>
                </a>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
