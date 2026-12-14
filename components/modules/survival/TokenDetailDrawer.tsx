"use client";

import { useMemo, useEffect } from "react";
import { useChart } from "@/lib/api";
import { useSurvivalStore } from "@/lib/store/use-survival-store";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CandlestickChart } from "@/components/charts/CandlestickChart";
import { ErrorPanel, EmptyPanel, LoadingPanel } from "@/components/ui/DataState";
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
    [pools, selectedPool]
  );

  const open = drawerOpen && Boolean(pool);

  const { data: chart, error, isLoading } = useChart(
    open && pool ? { pool: pool.address } : null,
    "24h"
  );

  // Lock body scroll while the modal is open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open || !pool) return null;

  const drained =
    pool.initialLiquidity > 0
      ? ((pool.currentLiquidity - pool.initialLiquidity) / pool.initialLiquidity) * 100
      : null;

  return (
    <>
      {/* Full-screen backdrop */}
      <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm" onClick={closeDrawer} />

      {/* Full-screen modal panel */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="relative flex h-full w-full max-h-[calc(100vh-2rem)] max-w-5xl flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">

          {/* Header */}
          <div className="flex flex-shrink-0 items-start justify-between border-b border-line px-6 py-5">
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
                <span className="text-fg-faint">{fmtDuration(pool.ageMinutes)} old</span>
              </div>
            </div>
            <Button variant="ghost" onClick={closeDrawer}>
              Close
            </Button>
          </div>

          {/* Scrollable body */}
          <div className="flex-1 overflow-y-auto">
            <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-3">

              {/* Left column: metrics + pool address */}
              <div className="space-y-4 lg:col-span-1">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
                  <Metric label="Current liquidity" value={fmtCompact(pool.currentLiquidity)} />
                  <Metric label="Initial liquidity" value={fmtCompact(pool.initialLiquidity)} />
                  <Metric
                    label="Change in liquidity"
                    value={drained === null ? "—" : `${drained >= 0 ? "+" : ""}${drained.toFixed(1)}%`}
                    tone={drained === null ? undefined : drained >= 0 ? "positive" : "negative"}
                  />
                  <Metric label="24h volume" value={fmtCompact(pool.volume24hUsd)} />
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
              <div className="lg:col-span-2">
                <h3 className="mb-3 text-sm font-semibold text-fg">
                  Price chart — onchain OHLCV (15-minute candles, last 24h)
                </h3>
                {error ? (
                  <ErrorPanel error={error} />
                ) : isLoading ? (
                  <LoadingPanel rows={6} label="Loading pool chart" />
                ) : chart && chart.candles.length > 0 ? (
                  <>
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
                              chart.changePct >= 0 ? "ml-2 text-positive" : "ml-2 text-negative"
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
        </div>
      </div>
    </>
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
    tone === "positive" ? "text-positive" : tone === "negative" ? "text-negative" : "text-fg";
  return (
    <div className="rounded-lg border border-line bg-base p-3">
      <div className="text-[11px] uppercase tracking-wide text-fg-faint">{label}</div>
      <div className={`tnum mt-1 font-mono text-sm font-bold ${color}`}>{value}</div>
    </div>
  );
}
