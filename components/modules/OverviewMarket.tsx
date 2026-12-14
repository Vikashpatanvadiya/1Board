"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useChart } from "@/lib/api";
import { fmtPrice, fmtPct } from "@/lib/format";
import { Term } from "@/components/onboarding/Term";
import type { Timeframe } from "@/lib/chart-types";
const PriceLine = dynamic(
  () =>
    import("@/components/charts/PriceLineChart").then(
      (module) => module.PriceLineChart,
    ),
  { ssr: false },
);
export function OverviewMarket() {
  const [range, setRange] = useState<Timeframe>("7d");
  const { data, error, isLoading, mutate } = useChart(
    { coin: "solana" },
    range,
  );
  const first = data?.series[0]?.v;
  const last = data?.series[data.series.length - 1]?.v;
  const change = first && last != null ? (last / first - 1) * 100 : null;
  return (
    <section
      aria-label="Solana price history"
      className="control-card flex min-w-0 flex-col gap-5 p-5 md:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full border border-line font-mono text-sm">
            ◎
          </span>
          <div>
            <h2 className="text-sm font-medium">
              Solana{" "}
              <span className="ml-1 font-mono text-xs text-fg-faint">SOL</span>
            </h2>
            <p className="mt-1 text-xs text-fg-faint">
              A pulse on the wider market
            </p>
          </div>
        </div>
        <Link
          href="/coins/solana"
          aria-label="Open Solana market details"
          className="inline-flex min-h-10 items-center gap-1 text-xs text-fg-soft hover:text-fg"
        >
          View asset
          <ArrowUpRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <span className="font-mono text-3xl tracking-tight">
            {last != null ? fmtPrice(last) : "—"}
          </span>
          {change != null && (
            <span
              className={`font-mono text-xs ${change < 0 ? "text-negative" : "text-positive"}`}
            >
              {fmtPct(change)} <span className="text-fg-faint">in range</span>
            </span>
          )}
        </div>
        <div
          role="group"
          aria-label="Price history range"
          className="flex gap-1 rounded-md border border-line p-1"
        >
          {(["24h", "7d", "30d", "90d"] as Timeframe[]).map((value) => (
            <button
              key={value}
              onClick={() => setRange(value)}
              aria-pressed={range === value}
              className={`min-h-9 min-w-10 rounded px-2 font-mono text-xs ${range === value ? "bg-raised text-fg" : "text-fg-faint hover:text-fg"}`}
            >
              {value}
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-64">
        {isLoading && !data ? (
          <div
            className="h-64 animate-pulse rounded-lg bg-raised"
            aria-label="Loading Solana price history"
          />
        ) : data && data.series.length > 1 ? (
          <PriceLine
            height={260}
            data={data.series.map((point) => ({
              time: point.t,
              value: point.v,
            }))}
          />
        ) : (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-sm text-fg-soft">
            <p>
              {error
                ? "Market history is temporarily unavailable."
                : "Not enough price observations yet."}
            </p>
            <button className="min-h-10 text-gold" onClick={() => mutate()}>
              Try again
            </button>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-fg-faint">
        <Term term="pool">Price is only part of the picture</Term>
        <span>
          {error || data?.stale ? "Delayed reading" : "CoinGecko price history"}
          {data?.dataAsOf
            ? ` · ${new Date(data.dataAsOf).toLocaleTimeString("en-US", { timeZone: "UTC", hour: "2-digit", minute: "2-digit" })} UTC`
            : ""}
        </span>
      </div>
    </section>
  );
}
