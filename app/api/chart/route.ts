import { provenanceResponse } from "@/lib/server/provenance-response";
import { isSolanaAddress, isCoinId } from "@/lib/validation";
import { NextResponse } from "next/server";
import { getCoinChart, getPoolChart } from "@/lib/analytics/charts";
import { isTimeframe } from "@/lib/chart-types";
import { hasApiKey } from "@/lib/coingecko/client";

export const dynamic = "force-dynamic";

/**
 * Chart data for the embeddable widgets.
 *
 *   /api/chart?coin=solana&tf=7d
 *   /api/chart?pool=<solana pool address>&tf=24h
 */
async function handleGET(request: Request) {
  const url = new URL(request.url);
  const coin = url.searchParams.get("coin");
  const pool = url.searchParams.get("pool");
  const tfParam = url.searchParams.get("tf");
  const timeframe = isTimeframe(tfParam) ? tfParam : "7d";

  if ((!coin && !pool) || (coin && pool) || (coin && !isCoinId(coin)) || (pool && !isSolanaAddress(pool)) || (tfParam && !isTimeframe(tfParam))) {
    return NextResponse.json(
      { error: "bad_request", message: "Pass either ?coin= or ?pool=" },
      { status: 400 }
    );
  }

  if (!hasApiKey()) {
    return NextResponse.json(
      {
        error: "no_api_key",
        message: "COINGECKO_API_KEY is not set — see README.",
      },
      { status: 503 }
    );
  }

  try {
    const payload = pool
      ? await getPoolChart(pool, timeframe)
      : await getCoinChart(coin!, timeframe);
    return NextResponse.json(payload, {
      headers: { "cache-control": "public, max-age=120, s-maxage=300" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    return NextResponse.json({ error: "upstream", message }, { status: 502 });
  }
}

export async function GET(...args: Parameters<typeof handleGET>) { return provenanceResponse(() => handleGET(...args)); }
