"use client";

import { useSurvival } from "@/lib/api";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { StatTile } from "@/components/ui/StatTile";
import { SurvivalCurve } from "@/components/charts/SurvivalCurve";
import { SurvivalHeatmap } from "@/components/modules/survival/SurvivalHeatmap";
import { ActivityComparison } from "@/components/modules/survival/ActivityComparison";
import { LiveFeed } from "@/components/modules/survival/LiveFeed";
import { TokenDetailDrawer } from "@/components/modules/survival/TokenDetailDrawer";
import { ErrorPanel, EmptyPanel, LoadingPanel } from "@/components/ui/DataState";
import { BlinkShare } from "@/components/solana/BlinkShare";
import { fmtAgo, fmtCompact, fmtNum } from "@/lib/format";
import type { CheckpointLabel, SurvivalRate } from "@/lib/types";

function rateFor(rates: SurvivalRate[], label: CheckpointLabel) {
  return rates.find((r) => r.label === label);
}

/** A checkpoint reads as a percentage only once pools have matured into it. */
function rateValue(rate: SurvivalRate | undefined): string {
  if (!rate || rate.pct === null) return "accruing";
  return `${rate.pct}%`;
}

function rateSub(rate: SurvivalRate | undefined, floor: number): string {
  if (!rate || rate.pct === null) return "no pool is this old yet";
  return `${fmtNum(rate.sampleSize)} pools · liquidity > $${fmtNum(floor)}`;
}

export default function SurvivalPage() {
  const { data, error, isLoading, mutate } = useSurvival();

  if (error && !data) {
    return (
      <div className="space-y-6">
        <Header />
        <ErrorPanel error={error} onRetry={() => mutate()} />
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Header />
        <Card>
          <LoadingPanel rows={6} label="Loading survival data" />
        </Card>
      </div>
    );
  }

  const { meta, rows, overall, livePools } = data;
  const oneHour = rateFor(overall.rates, "1h");
  const sixHour = rateFor(overall.rates, "6h");
  const oneDay = rateFor(overall.rates, "24h");
  const sevenDay = rateFor(overall.rates, "7d");
  const thirtyDay = rateFor(overall.rates, "30d");

  // Show the most informative available rates in the stat tiles.
  // If early checkpoints haven't been captured (pools were already old when
  // first sampled), surface the best available checkpoint rather than three
  // "accruing" tiles in a row.
  const hasEarlyData = (oneHour?.pct ?? null) !== null || (oneDay?.pct ?? null) !== null;
  const tileRates = hasEarlyData
    ? [
        { label: "Survives 1 Hour", rate: oneHour },
        { label: "Survives 6 Hours", rate: sixHour },
        { label: "Survives 24 Hours", rate: oneDay },
        { label: "Survives 7 Days", rate: sevenDay },
      ]
    : [
        { label: "Survives 7 Days", rate: sevenDay },
        { label: "Survives 30 Days", rate: thirtyDay },
        { label: "Survives 1 Hour", rate: oneHour },
        { label: "Survives 24 Hours", rate: oneDay },
      ];

  return (
    <div className="space-y-6">
      <Header />

      {/* Methodology is load-bearing here, so it sits above the numbers
          rather than in a footnote. */}
      <Card>
        <CardTitle
          right={
            <Badge tone={meta.usedMegafilter ? "positive" : "info"}>
              {meta.usedMegafilter ? "megafilter cohorts" : "forward sampling"}
            </Badge>
          }
        >
          How these numbers are produced
        </CardTitle>
        <p className="text-sm leading-6 text-fg-soft">{meta.samplingNote}</p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-fg-faint">
          <span>
            Tracking since{" "}
            <span className="text-fg-soft">
              {meta.trackingSince
                ? new Date(meta.trackingSince).toLocaleString()
                : "—"}
            </span>
          </span>
          <span>
            Collection runs <span className="text-fg-soft">{meta.captureRuns}</span>
          </span>
          <span>
            Dead below{" "}
            <span className="text-fg-soft">${fmtNum(meta.liquidityFloorUsd)}</span>{" "}
            reserves
          </span>
          <span>
            Inactive below{" "}
            <span className="text-fg-soft">${fmtNum(meta.activityFloorUsd)}</span>{" "}
            24h volume
          </span>
          <span>Snapshot {fmtAgo(meta.capturedAt)}</span>
        </div>
        {meta.matureCheckpoints.length === 0 ? (
          <p className="mt-3 rounded-lg border border-[var(--accent-gold-muted)] bg-[var(--accent-gold-muted)] p-3 text-xs leading-5 text-gold">
            Collection has just started — no cohort has reached its first
            checkpoint yet. Survival percentages appear as pools age past 1h, 6h,
            24h, 7d and 30d. Run{" "}
            <code className="font-mono">npm run collect survival</code> on a
            schedule to fill them in.
          </p>
        ) : !hasEarlyData && (sevenDay?.pct ?? null) !== null ? (
          <p className="mt-3 rounded-lg border border-line bg-raised p-3 text-xs leading-5 text-fg-soft">
            The 1h and 24h checkpoints show &ldquo;accruing&rdquo; because these pools were
            already older than 24h when first captured. Only the 7d checkpoint
            (and later) can be measured from this cohort. Run the collector on a
            regular schedule from day one to capture all checkpoints.
          </p>
        ) : null}
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Pools Sampled"
          value={fmtNum(meta.poolsTracked)}
          sub={`across ${rows.length} launchpad${rows.length === 1 ? "" : "s"}`}
        />
        {tileRates.map(({ label, rate }) => (
          <StatTile
            key={label}
            label={label}
            value={rateValue(rate)}
            sub={rateSub(rate, meta.liquidityFloorUsd)}
          />
        ))}
      </div>

      <Card>
        <CardTitle>Liquidity versus trading activity</CardTitle>
        <ActivityComparison rows={rows} floor={meta.liquidityFloorUsd} volumeFloor={meta.activityFloorUsd} />
      </Card>

      <Card>
        <CardTitle
          right={
            <span className="text-xs text-fg-faint">
              share still above the liquidity floor, with sample size
            </span>
          }
        >
          Survival by Launchpad
        </CardTitle>
        {rows.length > 0 ? (
          <SurvivalHeatmap data={rows} />
        ) : (
          <EmptyPanel title="No launchpad has enough sampled pools yet">
            A launchpad appears once at least five of its pools are being
            tracked.
          </EmptyPanel>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardTitle
            right={<span className="text-xs text-fg-faint">days since launch</span>}
          >
            Survival Curves
          </CardTitle>
          {rows.some((r) => r.curve.some((c) => c.pct !== null)) ? (
            <SurvivalCurve data={rows} />
          ) : (
            <EmptyPanel title="Curves start once cohorts mature">
              Each line needs at least one checkpoint with matured pools. Nothing
              is interpolated to fill the gap.
            </EmptyPanel>
          )}
        </Card>

        <Card>
          <CardTitle
            right={
              <span className="flex items-center gap-1.5 text-xs text-positive">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-positive" />
                latest captured
              </span>
            }
          >
            Newest Pools
          </CardTitle>
          {livePools.length > 0 ? (
            <LiveFeed pools={livePools} />
          ) : (
            <EmptyPanel title="No pools captured yet" />
          )}
        </Card>
      </div>

      <Card>
        <CardTitle>Initial Liquidity by Launchpad</CardTitle>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm" style={{ minWidth: 560 }}>
            <thead>
              <tr className="border-b border-line">
                {["Launchpad", "Pools", "Median initial liq.", "Mean initial liq.", "Still trading (24h)"].map(
                  (h) => (
                    <th
                      key={h}
                      className="whitespace-nowrap px-3 py-2.5 text-xs font-medium uppercase tracking-wide text-fg-faint"
                    >
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => {
                const active = rateFor(row.rates, "24h");
                return (
                  <tr
                    key={row.launchpad}
                    className={
                      "border-t border-line/50 " + (i % 2 ? "bg-base/40" : "")
                    }
                  >
                    <td className="px-3 py-2.5 font-medium text-fg">
                      {row.launchpadLabel}
                    </td>
                    <td className="tnum px-3 py-2.5 font-mono text-fg-soft">
                      {fmtNum(row.totalTokens)}
                    </td>
                    <td className="tnum px-3 py-2.5 font-mono text-fg-soft">
                      {fmtCompact(row.medianInitialLiquidity)}
                    </td>
                    <td className="tnum px-3 py-2.5 font-mono text-fg-soft">
                      {fmtCompact(row.avgInitialLiquidity)}
                    </td>
                    <td className="px-3 py-2.5 text-fg-soft">
                      {active && active.activePct !== null
                        ? `${active.activePct}%`
                        : "accruing"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs leading-5 text-fg-faint">
          Median is reported alongside the mean because a single deep pool skews
          the average badly on launchpads dominated by sub-$2,000 launches.
        </p>
      </Card>

      <BlinkShare />

      <TokenDetailDrawer pools={livePools} />
    </div>
  );
}

function Header() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">
        Launchpad Survival Study
      </h1>
      <p className="mt-1 text-sm text-fg-soft">
        A sampled cohort of new Solana pools, followed forward to see how many
        keep real liquidity — by launchpad.
      </p>
    </div>
  );
}
