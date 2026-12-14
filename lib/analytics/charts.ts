/**
 * Chart series for the embeddable widgets.
 *
 * Two kinds of target:
 *   coin — a CoinGecko coin id (aggregated across venues; best for SOL, JUP…)
 *   pool — a Solana DEX pool address (onchain OHLCV; the only option for
 *          long-tail tokens that have no CoinGecko listing)
 *
 * Data source: CoinGecko API — https://www.coingecko.com/en/api
 */
import {
  getCoinMarketChart,
  getCoinOhlc,
  getPoolOhlcv,
} from "@/lib/coingecko/endpoints";
import type { Candle, SeriesPoint } from "@/lib/types";
import type { ChartPayload, Timeframe } from "@/lib/chart-types";

export type { ChartPayload, Timeframe };

const DAYS: Record<Timeframe, number> = {
  "24h": 1,
  "7d": 7,
  "30d": 30,
  "90d": 90,
};

/** Pool OHLCV granularity that keeps each timeframe near 100–200 candles. */
const POOL_GRANULARITY: Record<
  Timeframe,
  { timeframe: "minute" | "hour" | "day"; aggregate: number; limit: number }
> = {
  "24h": { timeframe: "minute", aggregate: 15, limit: 96 },
  "7d": { timeframe: "hour", aggregate: 1, limit: 168 },
  "30d": { timeframe: "hour", aggregate: 4, limit: 180 },
  "90d": { timeframe: "day", aggregate: 1, limit: 90 },
};

function isoDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * lightweight-charts wants a "YYYY-MM-DD" string for daily data and a numeric
 * UNIX-seconds value for intraday. A stringified epoch is silently rejected,
 * so the numeric form has to stay a number all the way through.
 */
function timeFor(ms: number, intraday: boolean): string | number {
  return intraday ? Math.floor(ms / 1000) : isoDay(ms);
}

export async function getCoinChart(
  coinId: string,
  timeframe: Timeframe
): Promise<ChartPayload> {
  const days = DAYS[timeframe];
  // CoinGecko's OHLC granularity: <=2d → 30m, 3-30d → 4h, >30d → 4d. Anything
  // finer than a day needs numeric timestamps, not date strings.
  const intraday = days <= 30;

  const [ohlc, chart] = await Promise.all([
    getCoinOhlc(coinId, days),
    getCoinMarketChart(coinId, days),
  ]);

  const candles: Candle[] = dedupeByTime(
    ohlc.map(([t, o, h, l, c]) => ({
      time: timeFor(t, intraday),
      open: o,
      high: h,
      low: l,
      close: c,
      volume: 0,
    }))
  );

  // Volume comes from market_chart, matched to the nearest candle.
  const volumes = chart.total_volumes;
  if (volumes.length && candles.length) {
    for (const candle of candles) {
      const target = intraday
        ? Number(candle.time) * 1000
        : Date.parse(`${String(candle.time)}T00:00:00Z`);
      let best = 0;
      let bestGap = Infinity;
      for (const [t, v] of volumes) {
        const gap = Math.abs(t - target);
        if (gap < bestGap) {
          bestGap = gap;
          best = v;
        }
      }
      candle.volume = Math.round(best);
    }
  }

  const series: SeriesPoint[] = dedupeSeries(
    chart.prices.map(([t, v]) => ({
      t: timeFor(t, intraday),
      v: Number(v.toFixed(v >= 1 ? 4 : 10)),
    }))
  );

  const first = series[0]?.v ?? 0;
  const lastPrice = series[series.length - 1]?.v ?? 0;

  return {
    label: coinId,
    timeframe,
    source: "coin",
    candles,
    series,
    lastPrice,
    changePct: first > 0 ? ((lastPrice - first) / first) * 100 : null,
    capturedAt: new Date().toISOString(),
    attribution: "Data by CoinGecko",
  };
}

export async function getPoolChart(
  poolAddress: string,
  timeframe: Timeframe
): Promise<ChartPayload> {
  const g = POOL_GRANULARITY[timeframe];
  const res = await getPoolOhlcv(
    poolAddress,
    g.timeframe,
    g.aggregate,
    g.limit
  );

  const rows = (res.data?.attributes?.ohlcv_list ?? [])
    .slice()
    // the API returns newest first
    .sort((a, b) => a[0] - b[0]);

  const intraday = g.timeframe !== "day";

  const candles: Candle[] = dedupeByTime(
    rows.map(([t, o, h, l, c, v]) => ({
      time: timeFor(t * 1000, intraday),
      open: o,
      high: h,
      low: l,
      close: c,
      volume: Math.round(v),
    }))
  );

  const series: SeriesPoint[] = candles.map((c) => ({ t: c.time, v: c.close }));
  const first = series[0]?.v ?? 0;
  const lastPrice = series[series.length - 1]?.v ?? 0;

  const base = res.meta?.base;

  return {
    label: base ? `${base.symbol} / ${res.meta?.quote?.symbol ?? "SOL"}` : poolAddress,
    timeframe,
    source: "pool",
    candles,
    series,
    lastPrice,
    changePct: first > 0 ? ((lastPrice - first) / first) * 100 : null,
    capturedAt: new Date().toISOString(),
    attribution: "Data by CoinGecko (onchain)",
  };
}

/**
 * lightweight-charts throws on duplicate or unordered timestamps, so both
 * series are normalised before they ever reach a chart: sorted ascending, with
 * the last value kept for any repeated timestamp.
 */
function dedupeByTime(candles: Candle[]): Candle[] {
  const byTime = new Map<string | number, Candle>();
  for (const c of candles) byTime.set(c.time, c);
  return Array.from(byTime.values()).sort(compareTime);
}

function dedupeSeries(points: SeriesPoint[]): SeriesPoint[] {
  const byTime = new Map<string | number, SeriesPoint>();
  for (const p of points) byTime.set(p.t, p);
  return Array.from(byTime.values()).sort((a, b) =>
    compareTime({ time: a.t }, { time: b.t })
  );
}

function compareTime(
  a: { time: string | number },
  b: { time: string | number }
): number {
  if (typeof a.time === "number" && typeof b.time === "number") {
    return a.time - b.time;
  }
  return String(a.time).localeCompare(String(b.time));
}
