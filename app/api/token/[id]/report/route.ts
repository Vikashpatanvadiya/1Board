/**
 * GET  /api/token/[id]/report  — returns existing frozen report or creates one
 * POST /api/token/[id]/report  — force-creates a fresh frozen report
 *
 * Report snapshots are immutable: once created, the same URL returns the same numbers.
 */
import { NextRequest, NextResponse } from "next/server";
import { readSnapshot, writeSnapshot } from "@/lib/store";
import type { TokenVerdict } from "@/lib/types/terminal";
import { buildReport, type ReportData } from "@/lib/analytics/report";

export const dynamic = "force-dynamic";

function reportKey(mint: string, ts: string) {
  return `report:${mint}:${ts}`;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const resolvedParams = await params;
  const mint = resolvedParams.id;
  // Look for the most recent frozen report
  const indexKey = `report-index:${mint}`;
  const index = await readSnapshot<{ latest: string }>(indexKey);

  if (index?.latest) {
    const cached = await readSnapshot<ReportData>(reportKey(mint, index.latest));
    if (cached) return NextResponse.json(cached);
  }

  // No report yet — create one from the token snapshot
  return createReport(mint);
}

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const resolvedParams = await params;
  return createReport(resolvedParams.id);
}

async function createReport(mint: string): Promise<NextResponse> {
  const verdict = await readSnapshot<TokenVerdict>(`token:${mint}`);
  if (!verdict) {
    return NextResponse.json(
      { error: "not_found", message: "No token data found. Load the terminal page first." },
      { status: 404 }
    );
  }

  const report = buildReport(verdict);
  const ts = new Date(report.generatedAt).toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const key = reportKey(mint, ts);

  await writeSnapshot(key, report);
  await writeSnapshot(`report-index:${mint}`, { latest: ts });

  return NextResponse.json(report);
}
