import { provenanceResponse } from "@/lib/server/provenance-response";
import { NextResponse } from "next/server";
import { computeTreasury, readTreasury } from "@/lib/analytics/treasury";
import { hasApiKey } from "@/lib/coingecko/client";
import { writeSnapshot } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Treasury filings change rarely; the prices on top refresh hourly. */
const MAX_AGE_SECONDS = 3_600;

async function handleGET() {
  try {
    const stored = await readTreasury();
    const age = stored
      ? (Date.now() - Date.parse(stored.meta.capturedAt)) / 1000
      : Infinity;

    if (stored && age < MAX_AGE_SECONDS) return NextResponse.json(stored);

    if (!hasApiKey()) {
      if (stored) return NextResponse.json({ ...stored, stale: true });
      return NextResponse.json(
        {
          error: "no_api_key",
          message: "COINGECKO_API_KEY is not set — see README.",
        },
        { status: 503 }
      );
    }

    const payload = await computeTreasury();
    await writeSnapshot("treasury", payload);
    return NextResponse.json(payload);
  } catch (err) {
    const stored = await readTreasury();
    if (stored) return NextResponse.json({ ...stored, stale: true });
    const message = err instanceof Error ? err.message : "unknown error";
    return NextResponse.json({ error: "upstream", message }, { status: 502 });
  }
}

export async function GET(...args: Parameters<typeof handleGET>) { return provenanceResponse(() => handleGET(...args)); }
