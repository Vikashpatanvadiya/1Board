import { NextResponse } from "next/server";
import { computeNews } from "@/lib/analytics/news";
import { writeSnapshot } from "@/lib/store";
import { assertCronAuthorized } from "@/lib/server/cron-auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const denied = assertCronAuthorized(request);
  if (denied) return denied;

  try {
    const payload = await computeNews(2);
    await writeSnapshot("news", payload);
    return NextResponse.json({
      ok: true,
      capturedAt: payload.capturedAt,
      articles: payload.total,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
