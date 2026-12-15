import { NextResponse } from "next/server";

/**
 * Guards the cron routes.
 *
 * Vercel Cron sends a bearer token when CRON_SECRET is set. If the variable is
 * Production fails closed if configuration is missing; collectors write history
 * and can consume upstream credits.
 */
export function assertCronAuthorized(request: Request): NextResponse | null {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    if (process.env.VERCEL || process.env.NODE_ENV === "production") {
      return NextResponse.json({ error: "cron_not_configured" }, { status: 503 });
    }
    return null;
  }

  const header = request.headers.get("authorization");
  if (header === `Bearer ${secret}`) return null;

  return NextResponse.json({ error: "unauthorized" }, { status: 401 });
}
