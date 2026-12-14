import { NextResponse } from "next/server";
import { readNarrativesHistory } from "@/lib/analytics/narratives";

export const dynamic = "force-dynamic";

/**
 * GET /api/narratives/verify/[week]
 * Returns the memo txid and proof hash for a given ISO week (e.g. 2024-W45).
 * Used by the on-chain verification UI.
 */
export async function GET(
  _request: Request,
  { params }: { params: { week: string } }
) {
  const { week } = params;
  const history = await readNarrativesHistory();
  const entry = history.weeks.find((w) => w.week === week);

  if (!entry) {
    return NextResponse.json(
      { error: "not_found", message: `No data for week ${week}` },
      { status: 404 }
    );
  }

  return NextResponse.json({
    week: entry.week,
    capturedAt: entry.capturedAt,
    memoTxid: entry.memoTxid,
    solscanUrl: entry.memoTxid
      ? `https://solscan.io/tx/${entry.memoTxid}`
      : null,
    dominantSector: entry.dominantSector,
    rotationScore: entry.rotationScore,
  });
}
