"use client";

/**
 * /embed/chart — standalone embeddable chart
 *
 * Query params:
 *   assetType  coin | pool
 *   assetId    CoinGecko coin id  (when assetType=coin)
 *   network    solana             (when assetType=pool)
 *   address    pool address       (when assetType=pool)
 *   chart      price | liquidity | holders
 *   range      24h | 7d | 30d | 90d
 *   theme      dark | light | transparent
 *   h          height in px (200–800, default 400)
 *   vol        true | false — show volume bars (price chart only)
 *
 * Fetches immediately on mount, polls every 60 s (24h range) or 5 m (longer
 * ranges), pauses while document is hidden, retries failures with backoff.
 */

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CandlestickChart } from "@/components/charts/CandlestickChart";
import { PriceLineChart } from "@/components/charts/PriceLineChart";
import { isTimeframe, isEmbedChartType } from "@/lib/chart-types";
import type { EmbedDataPayload, Timeframe, EmbedChartType } from "@/lib/chart-types";
import type { ChartTheme } from "@/components/charts/CandlestickChart";
import { fmtCompact, fmtAgo, fmtPct, fmtPrice, fmtNum } from "@/lib/format";

// Polling intervals (ms) by range.
const POLL_INTERVAL: Record<Timeframe, number> = {
  "24h": 60_000,
  "7d": 300_000,
  "30d": 300_000,
  "90d": 600_000,
};

// Max back-off retries before showing "Stale".
const MAX_RETRIES = 4;

export default function EmbedChartPage() {
  return (
    <Suspense fallback={<div className="h-full w-full bg-[var(--bg-primary)]" />}>
      <EmbedChartInner />
    </Suspense>
  );
}

function EmbedChartInner() {
  const search = useSearchParams();

  // ── Parameter parsing (all user-controlled values sanitised here) ──
  const assetType = search.get("assetType") === "pool" ? "pool" : "coin";
  const rawId = search.get("assetId") ?? "";
  const rawAddress = search.get("address") ?? "";
  const network = search.get("network") ?? "solana";

  const chartParam = search.get("chart");
  const chart: EmbedChartType = isEmbedChartType(chartParam) ? chartParam : "price";

  const rangeParam = search.get("range");
  const range: Timeframe = isTimeframe(rangeParam) ? rangeParam : "7d";

  const themeParam = search.get("theme");
  const theme: "dark" | "light" | "transparent" =
    themeParam === "light" ? "light" : themeParam === "transparent" ? "transparent" : "dark";

  const height = Math.max(200, Math.min(800, Number(search.get("h")) || 400));
  const showVolume = search.get("vol") === "true";

  // ── Data fetching state ──
  const [data, setData] = useState<EmbedDataPayload | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "error" | "stale">("loading");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const retryCount = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Build the API URL — escape every user value.
  const apiUrl = buildApiUrl({ assetType, rawId, rawAddress, network, chart, range });

  const fetchData = useCallback(async (isBackground = false) => {
    if (!apiUrl) { setStatus("error"); setErrorMsg("Invalid parameters."); return; }

    if (!isBackground) setStatus((s) => s === "ok" ? "ok" : "loading");

    try {
      const res = await fetch(apiUrl, { cache: "no-store" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({})) as Record<string, string>;
        throw new Error(body.message ?? `HTTP ${res.status}`);
      }
      const json = await res.json() as EmbedDataPayload;
      setData(json);
      setStatus(json.stale ? "stale" : "ok");
      retryCount.current = 0;
    } catch (err) {
      retryCount.current += 1;
      if (retryCount.current > MAX_RETRIES) {
        setStatus("stale");
      } else {
        setStatus((s) => (s === "ok" ? "stale" : "error"));
        setErrorMsg(err instanceof Error ? err.message : "Unknown error");
      }
    }
  }, [apiUrl]);

  // ── Initial fetch + polling ──
  useEffect(() => {
    fetchData(false);

    const interval = POLL_INTERVAL[range];
    function schedule() {
      timerRef.current = setTimeout(async () => {
        if (document.visibilityState === "visible") {
          await fetchData(true);
        }
        schedule();
      }, interval);
    }
    schedule();

    // Pause while hidden, resume immediately when visible.
    function onVisibility() {
      if (document.visibilityState === "visible") {
        if (timerRef.current) clearTimeout(timerRef.current);
        fetchData(true).then(schedule);
      }
    }
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [fetchData, range]);

  // ── Notify parent of resize (for iframe autosizing) ──
  useEffect(() => {
    if (typeof window === "undefined" || window.parent === window) return;
    window.parent.postMessage(
      { type: "solana-embed-resize", height: document.body.scrollHeight },
      "*"
    );
  }, [data]);

  // ── Background color ──
  const bg =
    theme === "transparent"
      ? "transparent"
      : theme === "light"
        ? "var(--bg-primary)"
        : "var(--bg-primary)";

  const headerH = 48;
  const footerH = 28;
  const chartH = height - headerH - footerH;

  return (
    <div
      className={theme === "light" ? "theme-light" : undefined}
      style={{ height, overflow: "hidden", background: bg, display: "flex", flexDirection: "column" }}
    >
      {/* ── Header ── */}
      <div
        style={{ height: headerH, flexShrink: 0 }}
        className="flex items-center justify-between border-b border-line px-3"
      >
        <div className="flex min-w-0 flex-col">
          <div className="flex items-baseline gap-2">
            <span className="truncate text-xs font-semibold text-fg">
              {data?.asset.name ?? (assetType === "coin" ? rawId : rawAddress.slice(0, 10) + "…")}
            </span>
            {data?.latestValue !== null && data?.latestValue !== undefined && (
              <span className="tnum font-mono text-xs text-fg-soft">
                {chart === "price"
                  ? fmtPrice(data.latestValue)
                  : chart === "liquidity"
                    ? fmtCompact(data.latestValue)
                    : fmtNum(Math.round(data.latestValue))}
              </span>
            )}
            {data?.changePct !== null && data?.changePct !== undefined && (
              <span
                className={
                  "tnum font-mono text-xs " +
                  (data.changePct >= 0 ? "text-positive" : "text-negative")
                }
              >
                {fmtPct(data.changePct)}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="text-[10px] uppercase tracking-wide text-fg-faint">
            {chartLabel(chart)} · {range}
          </span>
          <LiveBadge status={status} />
        </div>
      </div>

      {/* ── Chart area ── */}
      <div style={{ height: chartH, flexShrink: 0, position: "relative" }}>
        {status === "loading" && !data ? (
          <EmbedSkeleton />
        ) : status === "error" && !data ? (
          <EmbedError message={errorMsg ?? "Failed to load data."} />
        ) : !data ? (
          <EmbedEmpty message="No data yet." />
        ) : data.historyNote ? (
          <EmbedHistoryNote note={data.historyNote} />
        ) : chart === "price" && data.ohlcv ? (
          <EmbedPriceChart
            ohlcv={data.ohlcv}
            height={chartH}
            showVolume={showVolume}
            theme={theme === "transparent" ? "dark" : theme as ChartTheme}
          />
        ) : chart === "liquidity" && data.liquidity ? (
          <EmbedScalarChart
            points={data.liquidity.map((p) => ({ time: p.timestamp, value: p.liquidityUsd }))}
            height={chartH}
            color="#3B82F6"
            theme={theme === "transparent" ? "dark" : theme as ChartTheme}
            format="compact"
          />
        ) : chart === "holders" && data.holderSeries ? (
          <EmbedScalarChart
            points={data.holderSeries.map((p) => ({ time: p.timestamp, value: p.holders }))}
            height={chartH}
            color="#8B5CF6"
            theme={theme === "transparent" ? "dark" : theme as ChartTheme}
            format="number"
          />
        ) : (
          <EmbedEmpty message="No chart data for this combination." />
        )}
      </div>

      {/* ── Footer ── */}
      <div
        style={{ height: footerH, flexShrink: 0 }}
        className="flex items-center justify-between border-t border-line px-3"
      >
        <span className="text-[10px] text-fg-faint">
          {data ? `Updated ${fmtAgo(data.lastUpdated)}` : ""}
        </span>
        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noreferrer"
          className="text-[10px] text-fg-faint hover:text-gold"
        >
          Data by CoinGecko
        </a>
      </div>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function LiveBadge({ status }: { status: "loading" | "ok" | "error" | "stale" }) {
  if (status === "loading") return (
    <span className="rounded-full bg-raised px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-fg-faint">
      Loading
    </span>
  );
  if (status === "stale") return (
    <span className="rounded-full bg-negative/10 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-negative">
      Stale
    </span>
  );
  if (status === "error") return (
    <span className="rounded-full bg-negative/10 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-negative">
      Error
    </span>
  );
  return (
    <span className="flex items-center gap-1 rounded-full bg-positive/10 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-positive">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-positive" />
      Live
    </span>
  );
}

function EmbedSkeleton() {
  return (
    <div className="flex h-full w-full flex-col gap-2 p-4" aria-label="Loading chart">
      {[...Array(5)].map((_, i) => (
        <div
          key={i}
          className="animate-pulse rounded bg-raised"
          style={{ height: 12, width: `${70 + (i % 3) * 10}%` }}
        />
      ))}
    </div>
  );
}

function EmbedError({ message }: { message: string }) {
  return (
    <div className="flex h-full items-center justify-center px-4 text-center">
      <div>
        <div className="text-sm font-medium text-negative">Chart unavailable</div>
        <div className="mt-1 text-xs text-fg-faint">{message}</div>
      </div>
    </div>
  );
}

function EmbedEmpty({ message }: { message: string }) {
  return (
    <div className="flex h-full items-center justify-center px-4 text-center text-xs text-fg-faint">
      {message}
    </div>
  );
}

function EmbedHistoryNote({ note }: { note: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" className="text-fg-faint opacity-50">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5"/>
        <path d="M12 7v5l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
      <p className="text-xs leading-5 text-fg-faint">{note}</p>
    </div>
  );
}

function EmbedPriceChart({
  ohlcv,
  height,
  showVolume,
  theme,
}: {
  ohlcv: { timestamp: number; open: number; high: number; low: number; close: number; volumeUsd: number }[];
  height: number;
  showVolume: boolean;
  theme: ChartTheme;
}) {
  const candles = ohlcv.map((p) => ({
    time: p.timestamp as string | number,
    open: p.open,
    high: p.high,
    low: p.low,
    close: p.close,
    volume: p.volumeUsd,
  }));
  return (
    <CandlestickChart
      data={candles}
      height={height}
      showVolume={showVolume}
      theme={theme}
    />
  );
}

function EmbedScalarChart({
  points,
  height,
  color,
  theme,
  format,
}: {
  points: { time: number; value: number }[];
  height: number;
  color: string;
  theme: ChartTheme;
  format: "compact" | "number";
}) {
  // Use PriceLineChart but override the gold color via CSS variable injection.
  // The PriceLineChart is already lightweight-charts under the hood.
  const data = points.map((p) => ({ time: p.time as string | number, value: p.value }));
  return (
    <ScalarAreaChart data={data} height={height} color={color} theme={theme} format={format} />
  );
}

// ── Scalar area chart (liquidity / holders) using lightweight-charts ──────────

import { useEffect as useEff, useRef as useRf } from "react";

function ScalarAreaChart({
  data,
  height,
  color,
  theme,
  format,
}: {
  data: { time: string | number; value: number }[];
  height: number;
  color: string;
  theme: ChartTheme;
  format: "compact" | "number";
}) {
  const ref = useRf<HTMLDivElement>(null);
  const chartRef = useRf<{ remove: () => void } | null>(null);

  useEff(() => {
    if (!ref.current) return;
    let cancelled = false;
    const grid = theme === "dark" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.06)";
    const border = theme === "dark" ? "#1F2937" : "#E5E7EB";

    import("lightweight-charts").then((mod) => {
      if (cancelled || !ref.current) return;
      ref.current.innerHTML = "";

      const chart = mod.createChart(ref.current, {
        height,
        autoSize: true,
        layout: {
          background: { color: "transparent" } as never,
          textColor: "#6B7280",
          fontFamily: "var(--font-jetbrains), ui-monospace, monospace",
          fontSize: 11,
        },
        grid: { vertLines: { color: grid }, horzLines: { color: grid } },
        rightPriceScale: {
          borderColor: border,
          scaleMargins: { top: 0.1, bottom: 0.05 },
        },
        timeScale: { borderColor: border, timeVisible: true },
        crosshair: { vertLine: { color: border, style: 2 }, horzLine: { color: border, style: 2 } },
      });

      const area = chart.addAreaSeries({
        lineColor: color,
        topColor: color + "30",
        bottomColor: color + "04",
        lineWidth: 2,
        priceFormat: {
          type: "custom",
          formatter: (v: number) =>
            format === "compact"
              ? fmtCompact(v).replace("$", "$")
              : fmtNum(Math.round(v)),
          minMove: format === "compact" ? 0.01 : 1,
        },
      });
      area.setData(data as never);
      chart.timeScale().fitContent();
      chartRef.current = chart;
    });

    return () => {
      cancelled = true;
      chartRef.current?.remove();
      chartRef.current = null;
    };
  }, [data, height, color, theme, format]);

  return <div ref={ref} className="w-full" />;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function chartLabel(chart: EmbedChartType): string {
  if (chart === "liquidity") return "Liquidity";
  if (chart === "holders") return "Holders";
  return "Price";
}

function buildApiUrl({
  assetType,
  rawId,
  rawAddress,
  network,
  chart,
  range,
}: {
  assetType: "coin" | "pool";
  rawId: string;
  rawAddress: string;
  network: string;
  chart: EmbedChartType;
  range: Timeframe;
}): string | null {
  const p = new URLSearchParams();
  p.set("assetType", assetType);
  p.set("chart", chart);
  p.set("range", range);

  if (assetType === "coin") {
    if (!rawId) return null;
    p.set("assetId", rawId);
  } else {
    if (!rawAddress) return null;
    p.set("network", network);
    p.set("address", rawAddress);
  }

  return `/api/embeds/data?${p.toString()}`;
}
