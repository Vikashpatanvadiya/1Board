import { NextResponse } from "next/server";
import { readSurvival, runSurvivalCollector } from "@/lib/analytics/survival";
import { hasApiKey } from "@/lib/coingecko/client";
import { loadModuleSnapshot } from "@/lib/server/module-snapshot";
import { MODULE_INTERVALS } from "@/lib/freshness";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const payload = await loadModuleSnapshot("survival", MODULE_INTERVALS.survival, async () => {
      if (!hasApiKey()) throw new Error("CoinGecko key unavailable");
      await runSurvivalCollector({ capturePages: 1, maxCheckpointCalls: 2 });
      const fresh = await readSurvival();
      if (!fresh) throw new Error("No cohort reading available");
      return fresh;
    });
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch {
    const stored = await readSurvival();
    if (stored) return NextResponse.json({ ...stored, dataAsOf: stored.meta.capturedAt, stale: true }, { headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({ error: "upstream_unavailable", message: "No cohort reading is available." }, { status: 503 });
  }
}
