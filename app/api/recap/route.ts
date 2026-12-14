import { NextResponse } from "next/server";
import {
  computeRecap,
  readRecap,
  readRecapIndex,
  runRecapCollector,
  todayUtc,
} from "@/lib/analytics/recap";
import { hasApiKey } from "@/lib/coingecko/client";

export const dynamic = "force-dynamic";

/**
 *   /api/recap            → index of dates that have a recap
 *   /api/recap?date=YYYY-MM-DD → that day's recap
 *
 * Historical recaps are only ever served from stored snapshots: a recap is a
 * point-in-time artefact, and rebuilding a past day from today's prices would
 * be a fabrication.
 */
export async function GET(request: Request) {
  const date = new URL(request.url).searchParams.get("date");

  if (!date) {
    return NextResponse.json(await readRecapIndex());
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json(
      { error: "bad_request", message: "date must be YYYY-MM-DD" },
      { status: 400 }
    );
  }

  const stored = await readRecap(date);
  if (stored) return NextResponse.json(stored);

  // Today's recap can be generated on demand; earlier days cannot.
  if (date === todayUtc() && hasApiKey()) {
    await runRecapCollector(date);
    const fresh = await readRecap(date);
    if (fresh) return NextResponse.json(fresh);
    return NextResponse.json(await computeRecap(date));
  }

  return NextResponse.json(
    {
      error: "not_found",
      message:
        `No recap stored for ${date}. Recaps are captured daily — run ` +
        `\`npm run collect recap\` to record today's.`,
    },
    { status: 404 }
  );
}
