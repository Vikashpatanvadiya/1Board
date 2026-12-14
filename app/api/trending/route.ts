import { NextResponse } from "next/server";
import { computeTrending } from "@/lib/analytics/trending";
import { readSnapshot, writeSnapshot } from "@/lib/store";
import { isPlanGated } from "@/lib/coingecko/client";
import type { TrendingPayload } from "@/lib/types";

export const dynamic = "force-dynamic";
const KEY = "trending";
const MAX_AGE = 600; // 10 min — CoinGecko refreshes trending every ~10-15 min

export async function GET() {
  const cached = await readSnapshot<TrendingPayload>(KEY);
  if (cached && Date.now() - Date.parse(cached.capturedAt) < MAX_AGE * 1000) {
    return NextResponse.json(cached);
  }
  try {
    const payload = await computeTrending();
    await writeSnapshot(KEY, payload);
    return NextResponse.json(payload);
  } catch (err) {
    if (cached) return NextResponse.json(cached);
    if (isPlanGated(err))
      return NextResponse.json({ error: "plan_gated", message: err.message }, { status: 403 });
    console.error("[/api/trending]", err);
    return NextResponse.json({ error: "fetch_failed", message: String(err) }, { status: 500 });
  }
}
