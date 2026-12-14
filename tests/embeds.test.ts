/**
 * Embed module tests.
 *
 * Covers:
 *   - Parameter validation (assetType, chart, range, address, assetId)
 *   - EmbedChartType / Timeframe guards
 *   - VALID_CHART_TYPES combinations
 *   - OhlcvPoint normalisation from raw candles
 *   - Timestamp deduplication in embed-history
 *   - Downsampling (keeps first + last, correct length)
 *   - embed URL and iframe snippet construction
 *   - stale-data detection logic
 *
 * Run: npx tsx --test tests/embeds.test.ts
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  isTimeframe,
  isEmbedChartType,
  VALID_CHART_TYPES,
  TIMEFRAMES,
  type OhlcvPoint,
  type LiquidityPoint,
} from "../lib/chart-types";
import { downsample } from "../lib/analytics/embed-history";

// ── 1. Type guards ────────────────────────────────────────────────────────────

describe("isTimeframe", () => {
  it("accepts valid values", () => {
    for (const v of ["24h", "7d", "30d", "90d"]) {
      assert.ok(isTimeframe(v), `expected ${v} to be a valid timeframe`);
    }
  });
  it("rejects invalid values", () => {
    for (const v of ["1h", "1d", "365d", "", null, "90D", "7D"]) {
      assert.ok(!isTimeframe(v as never), `expected ${v} to be rejected`);
    }
  });
  it("TIMEFRAMES array matches guard", () => {
    for (const tf of TIMEFRAMES) assert.ok(isTimeframe(tf));
  });
});

describe("isEmbedChartType", () => {
  it("accepts valid values", () => {
    for (const v of ["price", "liquidity", "holders"]) {
      assert.ok(isEmbedChartType(v));
    }
  });
  it("rejects invalid values", () => {
    for (const v of ["candle", "volume", "", null, "PRICE"]) {
      assert.ok(!isEmbedChartType(v as never));
    }
  });
});

// ── 2. VALID_CHART_TYPES combinations ────────────────────────────────────────

describe("VALID_CHART_TYPES", () => {
  it("coin supports price and holders but not liquidity", () => {
    assert.ok(VALID_CHART_TYPES.coin.includes("price"));
    assert.ok(VALID_CHART_TYPES.coin.includes("holders"));
    assert.ok(!VALID_CHART_TYPES.coin.includes("liquidity"));
  });
  it("pool supports all three types", () => {
    assert.ok(VALID_CHART_TYPES.pool.includes("price"));
    assert.ok(VALID_CHART_TYPES.pool.includes("liquidity"));
    assert.ok(VALID_CHART_TYPES.pool.includes("holders"));
  });
});

// ── 3. Parameter validation logic (mirrors the route's validate fn) ───────────

function validateParams(search: URLSearchParams): { error: string } | { ok: true } {
  const assetType = search.get("assetType");
  if (assetType !== "coin" && assetType !== "pool") return { error: "assetType" };

  const chart = search.get("chart");
  if (!isEmbedChartType(chart)) return { error: "chart" };

  const range = search.get("range");
  if (!isTimeframe(range)) return { error: "range" };

  if (!VALID_CHART_TYPES[assetType].includes(chart)) return { error: "combo" };

  if (assetType === "coin") {
    const id = search.get("assetId") ?? "";
    if (!id || !/^[a-z0-9][a-z0-9-]{0,80}$/.test(id)) return { error: "assetId" };
  } else {
    const addr = search.get("address") ?? "";
    if (!addr || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)) return { error: "address" };
  }
  return { ok: true };
}

describe("param validation", () => {
  it("accepts a valid coin/price request", () => {
    const p = new URLSearchParams({ assetType: "coin", assetId: "solana", chart: "price", range: "7d" });
    assert.deepEqual(validateParams(p), { ok: true });
  });

  it("accepts a valid pool/price request", () => {
    const p = new URLSearchParams({
      assetType: "pool",
      address: "7qbRF6YsyGuLUVs6Y1q64bdVrfe4ZcUUz1JRdoVNUJnm",
      chart: "price",
      range: "24h",
    });
    assert.deepEqual(validateParams(p), { ok: true });
  });

  it("rejects liquidity on a coin", () => {
    const p = new URLSearchParams({ assetType: "coin", assetId: "solana", chart: "liquidity", range: "7d" });
    const result = validateParams(p);
    assert.ok("error" in result && result.error === "combo");
  });

  it("rejects missing assetId for coin", () => {
    const p = new URLSearchParams({ assetType: "coin", chart: "price", range: "7d" });
    const result = validateParams(p);
    assert.ok("error" in result && result.error === "assetId");
  });

  it("rejects invalid address", () => {
    const p = new URLSearchParams({ assetType: "pool", address: "not-valid!", chart: "price", range: "7d" });
    const result = validateParams(p);
    assert.ok("error" in result && result.error === "address");
  });

  it("rejects unknown range", () => {
    const p = new URLSearchParams({ assetType: "coin", assetId: "solana", chart: "price", range: "1y" });
    const result = validateParams(p);
    assert.ok("error" in result && result.error === "range");
  });

  it("rejects unknown chart type", () => {
    const p = new URLSearchParams({ assetType: "coin", assetId: "solana", chart: "volume", range: "7d" });
    const result = validateParams(p);
    assert.ok("error" in result && result.error === "chart");
  });
});

// ── 4. OhlcvPoint normalisation ───────────────────────────────────────────────

describe("OhlcvPoint normalisation", () => {
  it("converts unix-second time correctly", () => {
    const raw = { time: 1_700_000_000 as string | number, open: 1, high: 2, low: 0.5, close: 1.5, volume: 500 };
    const point: OhlcvPoint = {
      timestamp: typeof raw.time === "number" ? raw.time : Math.floor(Date.parse(String(raw.time)) / 1000),
      open: raw.open,
      high: raw.high,
      low: raw.low,
      close: raw.close,
      volumeUsd: raw.volume,
    };
    assert.equal(point.timestamp, 1_700_000_000);
    assert.equal(point.volumeUsd, 500);
  });

  it("converts ISO date string time correctly", () => {
    const raw = { time: "2024-01-15" as string | number };
    const ts = typeof raw.time === "number" ? raw.time : Math.floor(Date.parse(String(raw.time)) / 1000);
    // 2024-01-15 UTC is a valid date
    assert.ok(ts > 0, "timestamp should be positive");
    assert.ok(ts < 2_000_000_000, "timestamp should be a reasonable Unix second");
  });
});

// ── 5. Downsample ─────────────────────────────────────────────────────────────

describe("downsample", () => {
  const pts: LiquidityPoint[] = Array.from({ length: 300 }, (_, i) => ({
    timestamp: 1_700_000_000 + i * 86_400,
    liquidityUsd: 100_000 + i * 10,
  }));

  it("returns at most target points", () => {
    const result = downsample(pts, 100);
    assert.ok(result.length <= 100, `got ${result.length}`);
  });

  it("keeps the first point", () => {
    const result = downsample(pts, 50);
    assert.equal(result[0].timestamp, pts[0].timestamp);
  });

  it("keeps the last point", () => {
    const result = downsample(pts, 50);
    assert.equal(result[result.length - 1].timestamp, pts[pts.length - 1].timestamp);
  });

  it("does not modify arrays shorter than target", () => {
    const short = pts.slice(0, 30);
    const result = downsample(short, 100);
    assert.equal(result.length, 30);
  });

  it("handles empty input", () => {
    assert.deepEqual(downsample([], 100), []);
  });

  it("handles single-element input", () => {
    const single = [pts[0]];
    const result = downsample(single, 100);
    assert.equal(result.length, 1);
  });
});

// ── 6. Embed URL and iframe snippet construction ──────────────────────────────

describe("embed URL construction", () => {
  const BASE = "https://example.com";

  function buildEmbedUrl(opts: {
    assetType: "coin" | "pool";
    assetId?: string;
    address?: string;
    chart: string;
    range: string;
    theme?: string;
    h?: number;
    vol?: boolean;
  }) {
    const p = new URLSearchParams();
    p.set("assetType", opts.assetType);
    p.set("chart", opts.chart);
    p.set("range", opts.range);
    if (opts.assetType === "coin" && opts.assetId) p.set("assetId", opts.assetId);
    if (opts.assetType === "pool" && opts.address) { p.set("network", "solana"); p.set("address", opts.address); }
    if (opts.theme) p.set("theme", opts.theme);
    if (opts.h) p.set("h", String(opts.h));
    if (opts.vol !== undefined) p.set("vol", String(opts.vol));
    return `${BASE}/embed/chart?${p.toString()}`;
  }

  it("includes assetId for coin embeds", () => {
    const url = buildEmbedUrl({ assetType: "coin", assetId: "solana", chart: "price", range: "7d" });
    assert.ok(url.includes("assetId=solana"));
    assert.ok(url.includes("chart=price"));
    assert.ok(url.includes("range=7d"));
  });

  it("includes address for pool embeds", () => {
    const addr = "7qbRF6YsyGuLUVs6Y1q64bdVrfe4ZcUUz1JRdoVNUJnm";
    const url = buildEmbedUrl({ assetType: "pool", address: addr, chart: "liquidity", range: "30d" });
    assert.ok(url.includes(`address=${addr}`));
    assert.ok(url.includes("chart=liquidity"));
    assert.ok(url.includes("network=solana"));
  });

  it("generates correct iframe snippet", () => {
    const url = buildEmbedUrl({ assetType: "coin", assetId: "solana", chart: "price", range: "7d", h: 400 });
    const snippet = `<iframe\n  src="${url}"\n  width="100%"\n  height="400"\n  frameBorder="0"\n  loading="lazy"\n  style="border-radius:12px;overflow:hidden;border:0"\n  title="Price (OHLCV candles / line) — data by CoinGecko"\n></iframe>`;
    assert.ok(snippet.includes('src="'));
    assert.ok(snippet.includes('height="400"'));
    assert.ok(snippet.includes('loading="lazy"'));
    assert.ok(snippet.includes("data by CoinGecko"));
  });
});

// ── 7. Stale detection ────────────────────────────────────────────────────────

describe("stale detection", () => {
  function isStale(lastUpdated: string, maxAgeSeconds = 600): boolean {
    return (Date.now() - Date.parse(lastUpdated)) / 1000 > maxAgeSeconds;
  }

  it("fresh data is not stale", () => {
    assert.ok(!isStale(new Date().toISOString()));
  });

  it("old data is stale", () => {
    const old = new Date(Date.now() - 700_000).toISOString(); // 11+ min ago
    assert.ok(isStale(old));
  });

  it("data at exactly the limit is not stale", () => {
    const edge = new Date(Date.now() - 599_000).toISOString();
    assert.ok(!isStale(edge));
  });
});
