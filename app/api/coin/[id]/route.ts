import { provenanceResponse } from "@/lib/server/provenance-response";
/**
 * GET /api/coin/[id]
 *
 * Returns full coin metadata, 7-day price chart, and per-coin insights.
 * API key stays on the server.
 */
import { NextRequest, NextResponse } from "next/server";
import { getCoinDetail, getCoinMarketChart, getCoinInsights } from "@/lib/coingecko/endpoints";
import { CoinGeckoError, isPlanGated } from "@/lib/coingecko/client";

export const dynamic = "force-dynamic";

async function handleGET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!id || !/^[a-z0-9-]+$/.test(id)) {
    return NextResponse.json({ error: "invalid_id" }, { status: 400 });
  }

  try {
    const [detail, chart, insights] = await Promise.all([
      getCoinDetail(id),
      getCoinMarketChart(id, 7).catch(() => null),
      getCoinInsights(id).catch(() => []), // non-fatal — not every coin has insights
    ]);

    return NextResponse.json({ detail, chart: chart ?? { prices: [], market_caps: [], total_volumes: [] }, chartUnavailable: chart === null, insights });
  } catch (err) {
    if (err instanceof CoinGeckoError) {
      if (err.status === 404) {
        return NextResponse.json({ error: "not_found" }, { status: 404 });
      }
      if (isPlanGated(err)) {
        return NextResponse.json({ error: "plan_gated", message: err.message }, { status: 403 });
      }
    }
    console.error("[/api/coin]", err);
    return NextResponse.json({ error: "fetch_failed", message: String(err) }, { status: 500 });
  }
}

export async function GET(...args: Parameters<typeof handleGET>) { return provenanceResponse(() => handleGET(...args)); }
