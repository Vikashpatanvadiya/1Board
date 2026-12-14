import { NextRequest, NextResponse } from "next/server";
import { readSnapshot, writeSnapshot } from "@/lib/store";
import { buildRadarSnapshot } from "@/lib/analytics/radar";
import type { RadarPayload } from "@/lib/types/terminal";

export const dynamic = "force-dynamic";
const KEY = "radar";
const MAX_AGE = 60 * 1000; // 30 min

export async function GET(req: NextRequest) {
  const cached = await readSnapshot<RadarPayload>(KEY);
  if (cached && cached.scoreVersion === 2 && Date.now() - Date.parse(cached.capturedAt) < MAX_AGE) {
    return withFilters(cached, req);
  }
  try {
    const payload = await buildRadarSnapshot();
    await writeSnapshot(KEY, payload);
    return withFilters(payload, req);
  } catch (err) {
    if (cached) return withFilters(cached, req);
    console.error("[/api/radar]", err);
    return NextResponse.json({ error: "fetch_failed", message: String(err) }, { status: 500 });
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
  if (lowConcentration) rows = rows.filter((r) => r.top10Pct === null || r.top10Pct < 0.35);
  if (risingLiquidity) rows = rows.filter((r) => r.liquidityRetention !== null && r.liquidityRetention > 1);

  return NextResponse.json({ ...payload, rows });
}
