import { loadModuleSnapshot } from "@/lib/server/module-snapshot";
import { MODULE_INTERVALS } from "@/lib/freshness";
/**
 * GET /api/top-movers?duration=24h
 *
 * Returns the top 20 gainers and losers for the given duration.
 * Requires a Pro (Analyst+) CoinGecko key.
 */
import { NextRequest, NextResponse } from "next/server";
import { computeTopMovers, type MoverDuration } from "@/lib/analytics/top-movers";
import { isPlanGated } from "@/lib/coingecko/client";

export const dynamic = "force-dynamic";

const VALID_DURATIONS: MoverDuration[] = ["1h", "24h", "7d", "14d", "30d"];

function snapshotKey(duration: string) {
  return `top-movers-${duration}`;
}

async function handleGET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("duration") ?? "24h";
  const duration = VALID_DURATIONS.includes(raw as MoverDuration)
    ? (raw as MoverDuration)
    : "24h";

  try {
    const payload = await loadModuleSnapshot(snapshotKey(duration), MODULE_INTERVALS["top-movers"], () => computeTopMovers(duration));
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: isPlanGated(error) ? "plan_gated" : "upstream_unavailable", message: "No movers reading available." }, { status: isPlanGated(error) ? 403 : 503 });
  }
}
export async function GET(req: NextRequest) { return handleGET(req); }
