/**
 * GET /api/embeds/data
 *
 * Unified, validated data endpoint for all embedded chart types.
 *
 * Query parameters:
 *   assetType  "coin" | "pool"           required
 *   assetId    CoinGecko coin id          required when assetType=coin
 *   network    "solana"                   required when assetType=pool
 *   address    Solana pool/token address  required when assetType=pool
 *   chart      "price" | "liquidity" | "holders"  required
 *   range      "24h" | "7d" | "30d" | "90d"       required
 *
 * Returns EmbedDataPayload (see lib/chart-types.ts).
 *
 * CORS: embeds must be loadable from any origin.
 * X-Frame-Options: not set so the /embed/chart route can be framed.
 */

import { NextResponse } from "next/server";
import { getCoinChart, getPoolChart } from "@/lib/analytics/charts";
import {
  appendLiquidityPoint,
  getLiquidityHistory,
  appendHolderPoint,
  getHolderHistory,
  downsample,
} from "@/lib/analytics/embed-history";
import { getCoinDetail, getPoolsMulti, getTopHolders } from "@/lib/coingecko/endpoints";
import { hasApiKey } from "@/lib/coingecko/client";
import {
  isTimeframe,
  isEmbedChartType,
  VALID_CHART_TYPES,
  type EmbedDataPayload,
  type EmbedChartType,
  type Timeframe,
  type OhlcvPoint,
  type LiquidityPoint,
  type HolderPoint,
} from "@/lib/chart-types";

export const dynamic = "force-dynamic";

/** Max data points served to the embed — keeps response size predictable. */
const MAX_POINTS = 200;

// ── CORS helper ───────────────────────────────────────────────────────────────

function corsHeaders() {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, OPTIONS",
    "access-control-allow-headers": "Content-Type",
    "cache-control": "public, max-age=60, s-maxage=120, stale-while-revalidate=300",
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders() });
}

// ── Input validation ──────────────────────────────────────────────────────────

type ValidatedParams = {
  assetType: "coin" | "pool";
  assetId: string;
  network: string;
  address: string;
  chart: EmbedChartType;
  range: Timeframe;
};

function validateParams(url: URL): ValidatedParams | { error: string } {
  const assetType = url.searchParams.get("assetType");
  if (assetType !== "coin" && assetType !== "pool") {
    return { error: "assetType must be 'coin' or 'pool'" };
  }

  const chart = url.searchParams.get("chart");
  if (!isEmbedChartType(chart)) {
    return { error: "chart must be 'price', 'liquidity', or 'holders'" };
  }

  const range = url.searchParams.get("range");
  if (!isTimeframe(range)) {
    return { error: "range must be '24h', '7d', '30d', or '90d'" };
  }

  const validCharts = VALID_CHART_TYPES[assetType];
  if (!validCharts.includes(chart)) {
    return { error: `chart '${chart}' is not valid for assetType '${assetType}'` };
  }

  if (assetType === "coin") {
    const assetId = url.searchParams.get("assetId") ?? "";
    if (!assetId) return { error: "assetId is required for assetType=coin" };
    // Basic sanity: coin ids are lowercase alphanumeric + hyphens
    if (!/^[a-z0-9][a-z0-9-]{0,80}$/.test(assetId)) {
      return { error: "assetId looks invalid" };
    }
    return { assetType, assetId, network: "coingecko", address: assetId, chart, range };
  } else {
    const network = url.searchParams.get("network") ?? "solana";
    const address = url.searchParams.get("address") ?? "";
    if (!address) return { error: "address is required for assetType=pool" };
    // Solana addresses are base58, 32-44 chars
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
      return { error: "address looks invalid (expected base58, 32-44 chars)" };
    }
    return { assetType, assetId: address, network, address, chart, range };
  }
}

// ── Main handler ─────────────────────────────────────────────────────────────

export async function GET(request: Request) {
  const url = new URL(request.url);
  const validated = validateParams(url);

  if ("error" in validated) {
    return NextResponse.json(
      { error: "bad_request", message: validated.error },
      { status: 400, headers: corsHeaders() }
    );
  }

  if (!hasApiKey()) {
    return NextResponse.json(
      { error: "no_api_key", message: "COINGECKO_API_KEY is not configured on this server." },
      { status: 503, headers: corsHeaders() }
    );
  }

  const { assetType, assetId, address, chart, range } = validated;

  try {
    const payload = await buildPayload({ assetType, assetId, address, chart, range });
    return NextResponse.json(payload, { headers: corsHeaders() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    return NextResponse.json(
      { error: "upstream", message },
      { status: 502, headers: corsHeaders() }
    );
  }
}

// ── Payload builder ───────────────────────────────────────────────────────────

async function buildPayload({
  assetType,
  assetId,
  address,
  chart,
  range,
}: {
  assetType: "coin" | "pool";
  assetId: string;
  address: string;
  chart: EmbedChartType;
  range: string;
}): Promise<EmbedDataPayload> {
  const tf = range as Parameters<typeof getCoinChart>[1];

  // ── PRICE ────────────────────────────────────────────────────────────────
  if (chart === "price") {
    const raw =
      assetType === "coin"
        ? await getCoinChart(assetId, tf)
        : await getPoolChart(address, tf);

    const ohlcv: OhlcvPoint[] = raw.candles.map((c) => ({
      timestamp: typeof c.time === "number" ? c.time : Math.floor(Date.parse(String(c.time)) / 1000),
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
      volumeUsd: c.volume,
    }));

    const name = assetType === "coin" ? raw.label : raw.label.split(" /")[0] ?? address.slice(0, 8);

    return {
      asset: { id: assetId, name, symbol: name, network: assetType === "coin" ? "coingecko" : "solana" },
      chart: "price",
      range: tf,
      ohlcv: downsample(ohlcv, MAX_POINTS),
      latestValue: raw.lastPrice,
      changePct: raw.changePct,
      lastUpdated: raw.capturedAt,
      stale: false,
      source: raw.attribution,
    };
  }

  // ── LIQUIDITY (pool only) ─────────────────────────────────────────────────
  if (chart === "liquidity") {
    // Try to append a fresh point before reading history (best-effort).
    await appendLiquidityPoint(address).catch(() => undefined);

    const { points, collectedFrom, enough } = await getLiquidityHistory(address, tf);

    // Get current pool info for the asset label.
    let poolName = address.slice(0, 8);
    let currentLiq: number | null = null;
    try {
      const res = await getPoolsMulti([address]);
      const pool = res.data?.[0];
      if (pool) {
        const attrs = pool.attributes;
        poolName = attrs.name ?? poolName;
        currentLiq = Number(attrs.reserve_in_usd ?? 0) || null;
      }
    } catch { /* non-fatal */ }

    if (!enough) {
      const historyNote = collectedFrom
        ? `History available from ${new Date(collectedFrom).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}. More data accumulates with each daily run.`
        : "Not enough historical data yet. Each collector run adds one point.";
      return {
        asset: { id: address, name: poolName, symbol: poolName, network: "solana" },
        chart: "liquidity",
        range: tf,
        liquidity: points,
        latestValue: currentLiq,
        changePct: null,
        lastUpdated: new Date().toISOString(),
        stale: false,
        source: "CoinGecko (onchain) snapshot collector",
        historyNote,
      };
    }

    const liqSeries = downsample(points, MAX_POINTS);
    const first = liqSeries[0]?.liquidityUsd ?? 0;
    const last = liqSeries[liqSeries.length - 1]?.liquidityUsd ?? 0;
    const changePct = first > 0 ? ((last - first) / first) * 100 : null;

    return {
      asset: { id: address, name: poolName, symbol: poolName, network: "solana" },
      chart: "liquidity",
      range: tf,
      liquidity: liqSeries,
      latestValue: last,
      changePct: changePct !== null ? Math.round(changePct * 100) / 100 : null,
      lastUpdated: new Date().toISOString(),
      stale: false,
      source: "CoinGecko (onchain) snapshot collector",
    };
  }

  // ── HOLDERS ───────────────────────────────────────────────────────────────
  if (chart === "holders") {
    // Try to fetch current holder count and append it.
    let currentHolders: number | null = null;
    let assetLabel = assetId;

    try {
      if (assetType === "coin") {
        const detail = await getCoinDetail(assetId);
        assetLabel = detail.name ?? assetId;
        const mintAddr =
          detail.platforms?.solana ??
          null;
        if (mintAddr) {
          const holdersRes = await getTopHolders(mintAddr);
          // CoinGecko returns individual holder rows, not a total count — sum ranks as a proxy.
          currentHolders = holdersRes.data?.attributes?.holders?.length ?? null;
        }
      } else {
        // For pools, resolve the base token then fetch holders.
        const poolRes = await getPoolsMulti([address]);
        const pool = poolRes.data?.[0];
        const baseAddr = pool?.relationships?.base_token?.data?.id?.split("_")[1] ?? null;
        assetLabel = pool?.attributes?.name?.split(" /")[0] ?? address.slice(0, 8);
        if (baseAddr) {
          const holdersRes = await getTopHolders(baseAddr);
          currentHolders = holdersRes.data?.attributes?.holders?.length ?? null;
        }
      }
    } catch { /* non-fatal */ }

    // Append snapshot if we got a valid count.
    if (currentHolders !== null) {
      await appendHolderPoint(assetId, currentHolders).catch(() => undefined);
    }

    const { points, collectedFrom, enough } = await getHolderHistory(assetId, tf);

    if (!enough) {
      const historyNote = collectedFrom
        ? `History available from ${new Date(collectedFrom).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}.`
        : "Not enough historical data yet — holder history accumulates with each daily collector run.";
      return {
        asset: { id: assetId, name: assetLabel, symbol: assetLabel, network: assetType === "coin" ? "coingecko" : "solana" },
        chart: "holders",
        range: tf,
        holderSeries: points,
        latestValue: currentHolders,
        changePct: null,
        lastUpdated: new Date().toISOString(),
        stale: false,
        source: "CoinGecko top-holders snapshot collector",
        historyNote,
      };
    }

    const holderSeries = downsample(points, MAX_POINTS);
    const first = holderSeries[0]?.holders ?? 0;
    const last = holderSeries[holderSeries.length - 1]?.holders ?? 0;
    const changePct = first > 0 ? ((last - first) / first) * 100 : null;

    return {
      asset: { id: assetId, name: assetLabel, symbol: assetLabel, network: assetType === "coin" ? "coingecko" : "solana" },
      chart: "holders",
      range: tf,
      holderSeries,
      latestValue: last,
      changePct: changePct !== null ? Math.round(changePct * 100) / 100 : null,
      lastUpdated: new Date().toISOString(),
      stale: false,
      source: "CoinGecko top-holders snapshot collector",
    };
  }

  // Should never reach here thanks to validation, but TypeScript needs it.
  throw new Error(`Unknown chart type: ${chart}`);
}
