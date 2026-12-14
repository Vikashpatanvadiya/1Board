import { NextResponse } from "next/server";
import { computeMarketIntel } from "@/lib/analytics/market-intel";
import { writeSnapshot } from "@/lib/store";
import { assertCronAuthorized } from "@/lib/server/cron-auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const denied = assertCronAuthorized(request);
  if (denied) return denied;

  try {
    const payload = await computeMarketIntel(90);
    await writeSnapshot("market-intel", payload);
    return NextResponse.json({
      ok: true,
      capturedAt: payload.capturedAt,
      fearGreedDays: payload.fearGreed.length,
      globalChartDays: payload.globalChart.length,
      currentFearGreed: payload.currentFearGreed?.value ?? null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
