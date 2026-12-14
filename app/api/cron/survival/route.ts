import { NextResponse } from "next/server";
import { runSurvivalCollector } from "@/lib/analytics/survival";
import { assertCronAuthorized } from "@/lib/server/cron-auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Sampling + checkpoint pass. Scheduled in vercel.json.
 *
 * Budget per run is deliberately small: at the default cadence this costs
 * about 8 calls, i.e. roughly 2,300/month against the Demo plan's 10,000.
 */
export async function GET(request: Request) {
  const denied = assertCronAuthorized(request);
  if (denied) return denied;

  try {
    const result = await runSurvivalCollector({
      capturePages: Number(process.env.SURVIVAL_CAPTURE_PAGES ?? 2),
      maxCheckpointCalls: Number(process.env.SURVIVAL_CHECKPOINT_CALLS ?? 6),
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
