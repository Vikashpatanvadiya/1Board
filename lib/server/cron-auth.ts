import { NextResponse } from "next/server";

/**
 * Guards the cron routes.
 *
 * Vercel Cron sends a bearer token when CRON_SECRET is set. If the variable is
 * unset the routes stay open, which is convenient locally and harmless for a
 * read-only collector, but it is worth setting in production.
 */
export function assertCronAuthorized(request: Request): NextResponse | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) return null;

  const header = request.headers.get("authorization");
  if (header === `Bearer ${secret}`) return null;

  return NextResponse.json({ error: "unauthorized" }, { status: 401 });
}
