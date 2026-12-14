import { NextResponse } from "next/server";
import { computeMarketIntel } from "@/lib/analytics/market-intel";
import { loadModuleSnapshot } from "@/lib/server/module-snapshot";
import { MODULE_INTERVALS } from "@/lib/freshness";
import { isPlanGated, hasApiKey } from "@/lib/coingecko/client";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const payload = await loadModuleSnapshot("market-intel", MODULE_INTERVALS["market-intel"], async () => {
      if (!hasApiKey()) throw new Error("CoinGecko key missing");
      return computeMarketIntel(90);
    });
    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: isPlanGated(error) ? "plan_gated" : "upstream_unavailable", message: "No successful module reading is available. Check CoinGecko access and retry." }, { status: isPlanGated(error) ? 403 : 503 });
  }
}
