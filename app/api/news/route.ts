import { provenanceResponse } from "@/lib/server/provenance-response";
/**
 * GET /api/news
 *
 * Returns the latest crypto news, Solana-first.
 * Requires a Pro (Analyst+) CoinGecko key.
 */
import { NextResponse } from "next/server";
import { computeNews } from "@/lib/analytics/news";
import { readSnapshot, writeSnapshot } from "@/lib/store";
import type { NewsPayload } from "@/lib/types";
import { isPlanGated } from "@/lib/coingecko/client";

export const dynamic = "force-dynamic";

const SNAPSHOT_KEY = "news";
const MAX_AGE_SECONDS = 900;

async function handleGET() {
  const cached = await readSnapshot<NewsPayload>(SNAPSHOT_KEY);
  if (cached) {
    const ageMs = Date.now() - Date.parse(cached.capturedAt);
    if (ageMs < MAX_AGE_SECONDS * 1000) {
      return NextResponse.json(cached);
    }
  }

  try {
    const payload = await computeNews(2);
    await writeSnapshot(SNAPSHOT_KEY, payload);
    return NextResponse.json(payload);
  } catch (err) {
    if (cached) return NextResponse.json({ ...cached, stale: true });
    if (isPlanGated(err)) {
      return NextResponse.json(
        { error: "plan_gated", message: "This feature requires a Pro CoinGecko key." },
        { status: 403 }
      );
    }
    console.error("[/api/news]", err);
    return NextResponse.json(
      { error: "fetch_failed", message: String(err) },
      { status: 500 }
    );
  }
}

export async function GET(...args: Parameters<typeof handleGET>) { return provenanceResponse(() => handleGET(...args)); }
