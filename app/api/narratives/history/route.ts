import { NextResponse } from "next/server";
import { readNarrativesHistory } from "@/lib/analytics/narratives";

export const dynamic = "force-dynamic";

/**
 * GET /api/narratives/history
 * Optional query params: ?from=YYYY-MM-DD&to=YYYY-MM-DD
 * Returns array of weekly summaries (no note text).
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const history = await readNarrativesHistory();

    let weeks = history.weeks;
    if (from) weeks = weeks.filter((w) => w.capturedAt >= from);
    if (to) weeks = weeks.filter((w) => w.capturedAt <= to + "T23:59:59Z");

    return NextResponse.json({ weeks });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    return NextResponse.json({ error: "upstream", message }, { status: 502 });
  }
}
