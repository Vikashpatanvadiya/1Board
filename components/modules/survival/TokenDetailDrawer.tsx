"use client";

import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/primitives/dialog";
import { useMemo } from "react";
import { useChart } from "@/lib/api";
import { useSurvivalStore } from "@/lib/store/use-survival-store";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CandlestickChart } from "@/components/charts/CandlestickChart";
import {
  ErrorPanel,
  EmptyPanel,
  LoadingPanel,
} from "@/components/ui/DataState";
import { fmtCompact, fmtDuration, fmtNum, fmtPrice } from "@/lib/format";
import type { LivePool } from "@/lib/types";

/**
 * Pool drilldown. The OHLCV call is made only when a pool is actually opened —
 * one API call per click rather than per render, which matters on the Demo plan.
 */
export function TokenDetailDrawer({ pools }: { pools: LivePool[] }) {
  const { selectedPool, drawerOpen, closeDrawer } = useSurvivalStore();

  const pool = useMemo(
    () => pools.find((p) => p.id === selectedPool) ?? null,
    [pools, selectedPool],
  );

  const open = drawerOpen && Boolean(pool);

  const {
    data: chart,
    error,
    isLoading,
  } = useChart(open && pool ? { pool: pool.address } : null, "24h");

  if (!open || !pool) return null;

  const drained =
    pool.initialLiquidity > 0
      ? ((pool.currentLiquidity - pool.initialLiquidity) /
          pool.initialLiquidity) *
        100
      : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) closeDrawer();
      }}
    >
      <DialogContent className="flex max-h-[90dvh] w-[calc(100vw_-_32px)] max-w-6xl flex-col gap-0 overflow-hidden rounded-xl p-0">
        <DialogTitle className="sr-only">{pool.name} pool details</DialogTitle>
        <DialogDescription className="sr-only">
          Reported liquidity, trading activity, and available CoinGecko price
          observations.
        </DialogDescription>
        {/* Header */}
        <div className="flex flex-shrink-0 items-start justify-between border-b border-line px-6 py-5 pr-16">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-fg">{pool.name}</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-fg-soft">
              <Badge
                tone={
                  pool.status === "new"
                    ? "gold"
                    : pool.status === "alive"
                      ? "positive"
                      : "negative"
                }
              >
                {pool.status}
              </Badge>
              <span>{pool.launchpadLabel}</span>
              <span className="text-fg-faint">
                {fmtDuration(pool.ageMinutes)} old
              </span>
            </div>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-3">
            {/* Left column: metrics + pool address */}
            <div className="space-y-4 lg:col-span-1">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
                <Metric
                  label="Current liquidity"
                  value={fmtCompact(pool.currentLiquidity)}
                />
                <Metric
                  label="Initial liquidity"
                  value={fmtCompact(pool.initialLiquidity)}
                />
                <Metric
                  label="Change in liquidity"
                  value={
                    drained === null
                      ? "—"
                      : `${drained >= 0 ? "+" : ""}${drained.toFixed(1)}%`
                  }
                  tone={
                    drained === null
                      ? undefined
                      : drained >= 0
                        ? "positive"
                        : "negative"
                  }
                />
                <Metric
                  label="24h volume"
                  value={fmtCompact(pool.volume24hUsd)}
                />
                <Metric label="24h trades" value={fmtNum(pool.txns24h)} />
                <Metric
                  label="Created"
                  value={new Date(pool.createdAt).toLocaleString()}
                />
              </div>

              <div className="rounded-lg border border-line bg-base p-3">
                <div className="text-[11px] uppercase tracking-wide text-fg-faint">
                  Pool address
                </div>
                <code className="mt-1 block break-all font-mono text-xs text-fg-soft">
                  {pool.address}
                </code>
                <a
                  className="mt-2 inline-block text-xs text-gold hover:underline"
                  href={`https://solscan.io/account/${pool.address}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View on Solscan →
                </a>
              </div>
            </div>

            {/* Right column: chart */}
            <div className="min-w-0 lg:col-span-2">
              <h3 className="mb-3 text-sm font-semibold text-fg">
                Price chart — onchain OHLCV (15-minute candles, last 24h)
              </h3>
              {error && !chart ? (
                <ErrorPanel error={error} />
              ) : isLoading && !chart ? (
                <LoadingPanel rows={6} label="Loading pool chart" />
              ) : chart && chart.candles.length > 0 ? (
                <>
                  {chart.candles.length === 1 && (
                    <p className="mb-3 rounded-lg border border-line p-3 text-xs leading-5 text-fg-soft">
                      First observed candle. A trend requires more observations;
                      this view shows the available trade interval.
                    </p>
                  )}
                  <CandlestickChart
                    data={chart.candles}
                    height={360}
                    showVolume
                  />
                  <div className="mt-2 flex items-center justify-between text-xs text-fg-faint">
                    <span>
                      Last {fmtPrice(chart.lastPrice)}
                      {chart.changePct !== null && (
                        <span
                          className={
                            chart.changePct >= 0
                              ? "ml-2 text-positive"
                              : "ml-2 text-negative"
                          }
                        >
                          {chart.changePct >= 0 ? "+" : ""}
                          {chart.changePct.toFixed(1)}%
                        </span>
                      )}
                    </span>
                    <span>{chart.attribution}</span>
                  </div>
                </>
              ) : (
                <EmptyPanel title="No candles yet">
                  This pool is too new to have a completed 15-minute candle.
                  CoinGecko returns OHLCV data once the pool has traded through
                  at least one full interval. Check back in a few minutes.
                </EmptyPanel>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "positive" | "negative";
}) {
  const color =
    tone === "positive"
      ? "text-positive"
      : tone === "negative"
        ? "text-negative"
        : "text-fg";
  return (
    <div className="rounded-lg border border-line bg-base p-3">
      <div className="text-[11px] uppercase tracking-wide text-fg-faint">
        {label}
      </div>
      <div className={`tnum mt-1 font-mono text-sm font-bold ${color}`}>
        {value}
      </div>
    </div>
  );
}
