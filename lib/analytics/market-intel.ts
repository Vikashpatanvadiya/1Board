/**
 * Market Intelligence — Fear & Greed + Global Market Cap chart.
 *
 * Both endpoints are Analyst-plan (Pro+) only on CoinGecko.
 *
 * Actual response shapes (verified against the live API):
 *   /global/fear_and_greed_chart → { fear_and_greed: [timestamp_ms, value, label][] }
 *   /global/market_cap_chart     → { market_cap_chart: { market_cap: [ts_ms, usd][], volume: [ts_ms, usd][] } }
 *
 * Data source: CoinGecko API — https://www.coingecko.com/en/api
 */
import { getFearAndGreedChart, getGlobalMarketCapChart } from "@/lib/coingecko/endpoints";
import type { FearGreedPoint, GlobalMarketCapPoint, MarketIntelPayload } from "@/lib/types";

function fearLabel(value: number): string {
  if (value <= 20) return "Extreme Fear";
  if (value <= 40) return "Fear";
  if (value <= 60) return "Neutral";
  if (value <= 80) return "Greed";
  return "Extreme Greed";
}

function isoDate(timestampMs: number): string {
  return new Date(timestampMs).toISOString().slice(0, 10);
}

export async function computeMarketIntel(days = 90): Promise<MarketIntelPayload> {
  const [fearData, capData] = await Promise.all([
    getFearAndGreedChart(days),
    getGlobalMarketCapChart(days),
  ]);

  // fear_and_greed is an array of [timestamp_ms, value, label_string]
  const fearGreed: FearGreedPoint[] = (fearData.fear_and_greed ?? [])
    .slice()
    .sort((a, b) => a[0] - b[0])
    .map(([ts, val]) => ({
      date: isoDate(ts),
      value: Math.round(val),
      label: fearLabel(val),
    }));

  // market_cap_chart.market_cap is an array of [timestamp_ms, usd]
  const capEntries = capData.market_cap_chart?.market_cap ?? [];
  const volEntries = capData.market_cap_chart?.volume ?? [];

  const globalChart: GlobalMarketCapPoint[] = capEntries
    .map(([ts, mc], i) => ({
      date: isoDate(ts),
      marketCap: Math.round(mc),
      volume: Math.round(volEntries[i]?.[1] ?? 0),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const currentFearGreed = fearGreed[fearGreed.length - 1] ?? null;

  return {
    capturedAt: new Date().toISOString(),
    fearGreed,
    globalChart,
    currentFearGreed,
  };
}
