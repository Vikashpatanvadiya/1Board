import { MODULE_INTERVALS } from "@/lib/freshness";
import { loadModuleSnapshot } from "@/lib/server/module-snapshot";
import { hasApiKey } from "@/lib/coingecko/client";
import { readSurvival, runSurvivalCollector } from "@/lib/analytics/survival";
import { NextRequest, NextResponse } from "next/server";
import { readSnapshot } from "@/lib/store";
import { buildRadarSnapshot } from "@/lib/analytics/radar";
import type { RadarPayload } from "@/lib/types/terminal";

export const dynamic = "force-dynamic";
const KEY = "radar";

export async function GET(req: NextRequest) {
  try {
    // Update underlying cohort before deriving a current Radar reading.
    await loadModuleSnapshot("survival", MODULE_INTERVALS.survival, async () => {
      if (!hasApiKey()) throw new Error("CoinGecko key unavailable");
      await runSurvivalCollector({ capturePages: 1, maxCheckpointCalls: 2 });
      const study = await readSurvival();
      if (!study) throw new Error("No cohort");
      return study;
    });
    const payload = await loadModuleSnapshot("radar", MODULE_INTERVALS.radar, buildRadarSnapshot);
    return withFilters(payload, req);
  } catch {
    const cached = await readSnapshot<RadarPayload>(KEY);
    if (cached) return withFilters({ ...cached, stale: true } as RadarPayload, req);
    return NextResponse.json({ error: "upstream_unavailable" }, { status: 503 });
  }
}

function withFilters(payload: RadarPayload, req: NextRequest): NextResponse {
  const sp = req.nextUrl.searchParams;
  const verdictFilter = sp.get("verdict");
  const sectorFilter = sp.get("sector");
  const maxAge = sp.get("maxAgeDays") ? parseFloat(sp.get("maxAgeDays")!) * 24 : null;
  const survivorsOnly = sp.get("survivors") === "1";
  const lowConcentration = sp.get("lowConc") === "1";
  const risingLiquidity = sp.get("rising") === "1";

  let rows = payload.rows;
  if (verdictFilter) rows = rows.filter((r) => r.verdict === verdictFilter);
  if (sectorFilter) rows = rows.filter((r) => r.sector === sectorFilter);
  if (maxAge !== null) rows = rows.filter((r) => r.ageHours <= maxAge);
  if (survivorsOnly) rows = rows.filter((r) => r.verdict === "survivor");
  if (lowConcentration) rows = rows.filter((r) => r.top10Pct !== null && r.top10Pct < 0.35);
  if (risingLiquidity) rows = rows.filter((r) => r.liquidityRetention !== null && r.liquidityRetention > 1);

  return NextResponse.json({ ...payload, rows }, { headers: { "Cache-Control": "no-store" } });
}
