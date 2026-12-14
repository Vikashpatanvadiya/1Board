import { provenanceResponse } from "@/lib/server/provenance-response";
import { NextResponse } from "next/server";
import { computeNarratives, readNarratives } from "@/lib/analytics/narratives";
import { hasApiKey } from "@/lib/coingecko/client";
import { writeSnapshot } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Sector shares move slowly; half an hour is plenty. */
const MAX_AGE_SECONDS = 60;

async function handleGET() {
  try {
    const stored = await readNarratives();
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

    const payload = await computeNarratives();
    await writeSnapshot("narratives", payload);
    return NextResponse.json(payload);
  } catch (err) {
    const stored = await readNarratives();
    if (stored) return NextResponse.json({ ...stored, stale: true });
    const message = err instanceof Error ? err.message : "unknown error";
    return NextResponse.json({ error: "upstream", message }, { status: 502 });
  }
}

export async function GET(...args: Parameters<typeof handleGET>) { return provenanceResponse(() => handleGET(...args)); }
