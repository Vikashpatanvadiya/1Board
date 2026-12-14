import { NextResponse } from "next/server";
import { getKeyInfo, getPlan, getUsage, hasApiKey } from "@/lib/coingecko/client";

export const dynamic = "force-dynamic";

/** API budget, for the footer readout. */
export async function GET() {
  if (!hasApiKey()) {
    return NextResponse.json({ configured: false, plan: getPlan() });
  }

  const local = await getUsage();
  const remote = await getKeyInfo();

  return NextResponse.json({
    configured: true,
    plan: remote?.plan ?? local.plan,
    // CoinGecko's own numbers when available, local tally otherwise.
    used: remote?.current_total_monthly_calls ?? local.calls,
    limit: remote?.monthly_call_credit ?? local.limit,
    remaining: remote?.current_remaining_monthly_calls ?? null,
    rpm: remote?.rate_limit_request_per_minute ?? null,
    cacheHits: local.cacheHits,
    rateLimited: local.rateLimited,
    authoritative: Boolean(remote),
  });
}
