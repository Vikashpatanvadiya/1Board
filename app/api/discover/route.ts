import { parseDiscoveryFilters } from "@/lib/discovery-filters";
import { provenanceResponse } from "@/lib/server/provenance-response";
import { NextResponse } from "next/server";
import { cgFetch, getPlan, CoinGeckoError } from "@/lib/coingecko/client";
import type Coingecko from "@coingecko/coingecko-typescript";

export const dynamic = "force-dynamic";
async function handleGET(request: Request) {
  if (getPlan() !== "pro") return NextResponse.json({ error: "Analyst access or above is required for Coins Megafilter." }, { status: 403 });
  const search = new URL(request.url).searchParams;
  let filters: ReturnType<typeof parseDiscoveryFilters>;
  try { filters = parseDiscoveryFilters(search); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid filters" }, { status: 400 }); }
  const { cap, minCap, volume, page, sort, momentum } = filters;
  try {
    // SDK 9.1.1 does not yet generate a named Coins Megafilter method.
    // Generic SDK request uses the verified official endpoint and shared retry/cache.
    const coins = await cgFetch<Coingecko.Coins.MarketGetResponse>("/coins/megafilter", { vs_currency: "usd", asset_platform_id: "solana", market_cap_usd_min: minCap, market_cap_usd_max: cap, volume_usd_min: volume, order: sort, ...(momentum === "any" ? {} : { price_change_percentage_duration: "24h", ...(momentum === "rising" ? { price_change_percentage_min: 0 } : { price_change_percentage_max: 0 }) }), page, price_change_percentage: "24h,7d", sparkline: false }, { ttl: 120, staleOnError: false });
    return NextResponse.json({ coins, capturedAt: new Date().toISOString(), filters, source: "CoinGecko /coins/megafilter", note: "Up to 20 listed coins per page. Solana native coin is excluded by the platform filter. Market data includes all venues, not only Solana DEXes." });
  } catch (error) {
    return NextResponse.json({ error: error instanceof CoinGeckoError ? `CoinGecko returned ${error.status}. Check endpoint access and plan.` : "CoinGecko discovery unavailable." }, { status: 503 });
  }
}

export async function GET(...args: Parameters<typeof handleGET>) { return provenanceResponse(() => handleGET(...args)); }
