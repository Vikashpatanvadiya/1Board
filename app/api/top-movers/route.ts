import { provenanceResponse } from "@/lib/server/provenance-response";
/**
 * GET /api/top-movers?duration=24h
 *
 * Returns the top 20 gainers and losers for the given duration.
 * Requires a Pro (Analyst+) CoinGecko key.
 */
import { NextRequest, NextResponse } from "next/server";
import { computeTopMovers, type MoverDuration } from "@/lib/analytics/top-movers";
import { readSnapshot, writeSnapshot } from "@/lib/store";
import type { TopMoversPayload } from "@/lib/types";
import { isPlanGated } from "@/lib/coingecko/client";

export const dynamic = "force-dynamic";

const VALID_DURATIONS: MoverDuration[] = ["1h", "24h", "7d", "14d", "30d"];
const MAX_AGE_SECONDS = 60;

function snapshotKey(duration: string) {
  return `top-movers-${duration}`;
}

async function handleGET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("duration") ?? "24h";
  const duration = VALID_DURATIONS.includes(raw as MoverDuration)
    ? (raw as MoverDuration)
    : "24h";

  const cached = await readSnapshot<TopMoversPayload>(snapshotKey(duration));
  if (cached) {
    const ageMs = Date.now() - Date.parse(cached.capturedAt);
    if (ageMs < MAX_AGE_SECONDS * 1000) {
      return NextResponse.json(cached);
    }
  }

  try {
    const payload = await computeTopMovers(duration);
    await writeSnapshot(snapshotKey(duration), payload);
    return NextResponse.json(payload);
  } catch (err) {
    if (cached) return NextResponse.json({ ...cached, stale: true });
    if (isPlanGated(err)) {
      return NextResponse.json(
        { error: "plan_gated", message: "This feature requires a Pro CoinGecko key." },
        { status: 403 }
      );
    }
    console.error("[/api/top-movers]", err);
    return NextResponse.json(
      { error: "fetch_failed", message: String(err) },
      { status: 500 }
    );
  }
}

export async function GET(...args: Parameters<typeof handleGET>) { return provenanceResponse(() => handleGET(...args)); }
