import { NextResponse } from "next/server";
import { captureSources } from "@/lib/coingecko/provenance";
export async function provenanceResponse(run: () => Promise<Response>): Promise<Response> {
  const { value: response, reads } = await captureSources(run);
  if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return response;
  const body = await response.json();
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json(body, { status: response.status });
  const dataAsOf = reads.length ? reads.map(read => read.fetchedAt).sort()[0] : body.dataAsOf ?? body.meta?.dataAsOf ?? body.capturedAt ?? body.meta?.capturedAt ?? null;
  return NextResponse.json({ ...body, dataAsOf, stale: body.stale === true || reads.some(read => read.stale) }, { status: response.status, headers: { "Cache-Control": "no-store" } });
}
