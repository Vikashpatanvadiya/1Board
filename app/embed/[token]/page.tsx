"use client";

import { Suspense, useEffect } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useChart } from "@/lib/api";
import { CandlestickChart } from "@/components/charts/CandlestickChart";
import { PriceLineChart } from "@/components/charts/PriceLineChart";
import { isTimeframe, type Timeframe } from "@/lib/chart-types";
import { fmtPct, fmtPrice } from "@/lib/format";

/**
 * Chromeless, embeddable chart.
 *
 *   /embed/solana?type=coin&chart=candlestick&tf=7d&theme=dark&h=400&vol=true
 *   /embed/<poolAddress>?type=pool&tf=24h
 *
 * Fetches on load, so a chart pasted into a post stays current afterwards.
 * CoinGecko attribution is baked into the frame rather than left to whoever
 * embeds it.
 */
export default function EmbedPage() {
  const params = useParams<{ token: string }>();
  return (
    <Suspense fallback={<div className="h-full w-full bg-base" />}>
      <EmbedInner token={decodeURIComponent(params.token)} />
    </Suspense>
  );
}

function EmbedInner({ token }: { token: string }) {
  const search = useSearchParams();

  const kind = search.get("type") === "pool" ? "pool" : "coin";
  const chartType = search.get("chart") === "price" ? "price" : "candlestick";
  const tfParam = search.get("tf");
  const timeframe: Timeframe = isTimeframe(tfParam) ? tfParam : "7d";
  const theme = search.get("theme") === "light" ? "light" : "dark";
  const height = Math.max(200, Math.min(800, Number(search.get("h")) || 400));
  const showVolume = search.get("vol") === "true";

  const { data, error, isLoading } = useChart(
    kind === "pool" ? { pool: token } : { coin: token },
    timeframe
  );

  // Let the host page size the iframe to the content.
  useEffect(() => {
    const send = () => {
      if (typeof window === "undefined" || window.parent === window) return;
      window.parent.postMessage(
        {
          type: "solana-dashboard-embed-resize",
          token,
          height: document.body.scrollHeight,
        },
        "*"
      );
    };
    send();
    const observer = new ResizeObserver(send);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, [token]);

  const chartHeight = height - 44; // leave room for the header strip

  return (
    <div
      className={theme === "light" ? "theme-light" : undefined}
      style={{ height, overflow: "hidden", background: "var(--bg-primary)" }}
    >
      <div className="flex items-center justify-between border-b border-line px-3 py-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-xs font-semibold text-fg">
            {data?.label ?? token}
          </span>
          {data && (
            <>
              <span className="tnum font-mono text-xs text-fg-soft">
                {fmtPrice(data.lastPrice)}
              </span>
              {data.changePct !== null && (
                <span
                  className={
                    "tnum font-mono text-xs " +
                    (data.changePct >= 0 ? "text-positive" : "text-negative")
                  }
                >
                  {fmtPct(data.changePct)}
                </span>
              )}
            </>
          )}
        </div>
        <span className="shrink-0 text-[10px] uppercase tracking-wide text-fg-faint">
          {timeframe}
        </span>
      </div>

      <div style={{ height: chartHeight }}>
        {error ? (
          <div className="flex h-full items-center justify-center px-4 text-center text-xs text-fg-faint">
            {error.isMissingKey
              ? "This embed needs a CoinGecko API key on the server."
              : "Chart data unavailable right now."}
          </div>
        ) : isLoading || !data ? (
          <div className="flex h-full items-center justify-center text-xs text-fg-faint">
            Loading…
          </div>
        ) : data.candles.length === 0 ? (
          <div className="flex h-full items-center justify-center px-4 text-center text-xs text-fg-faint">
            No price history for this target yet.
          </div>
        ) : chartType === "candlestick" ? (
          <CandlestickChart
            data={data.candles}
            height={chartHeight}
            showVolume={showVolume}
            theme={theme}
          />
        ) : (
          <PriceLineChart
            data={data.series.map((p) => ({ time: p.t, value: p.v }))}
            height={chartHeight}
            theme={theme}
          />
        )}
      </div>

      <a
        href="https://www.coingecko.com/en/api"
        target="_blank"
        rel="noreferrer"
        className="absolute bottom-1 right-2 text-[10px] text-fg-faint hover:text-gold"
      >
        Data by CoinGecko
      </a>
    </div>
  );
}
