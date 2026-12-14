import { provenanceResponse } from "@/lib/server/provenance-response";
import { NextResponse } from "next/server";
import { computeNewlyListed } from "@/lib/analytics/newly-listed";
import { readSnapshot, writeSnapshot } from "@/lib/store";
import { isPlanGated } from "@/lib/coingecko/client";
import type { NewlyListedPayload } from "@/lib/types";

export const dynamic = "force-dynamic";
const KEY = "newly-listed";
const MAX_AGE = 1800; // 30 min

async function handleGET() {
  const cached = await readSnapshot<NewlyListedPayload>(KEY);
  if (cached && Date.now() - Date.parse(cached.capturedAt) < MAX_AGE * 1000) {
    return NextResponse.json(cached);
  }
  try {
    const payload = await computeNewlyListed();
    await writeSnapshot(KEY, payload);
    return NextResponse.json(payload);
  } catch (err) {
    if (cached) return NextResponse.json({ ...cached, stale: true });
    if (isPlanGated(err))
      return NextResponse.json({ error: "plan_gated", message: err.message }, { status: 403 });
    console.error("[/api/newly-listed]", err);
    return NextResponse.json({ error: "fetch_failed", message: String(err) }, { status: 500 });
  }
}

export async function GET(...args: Parameters<typeof handleGET>) { return provenanceResponse(() => handleGET(...args)); }
