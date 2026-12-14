import { provenanceResponse } from "@/lib/server/provenance-response";
import { NextResponse } from "next/server";
import { getTrendingPools } from "@/lib/coingecko/endpoints";
import { isPlanGated } from "@/lib/coingecko/client";

export const dynamic = "force-dynamic";

function num(s: string | null | undefined): number {
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

async function handleGET() {
  try {
    const raw = await getTrendingPools(1);

    const pools = raw.data.map((pool) => {
      const a = pool.attributes;
      const dexId = pool.relationships?.dex?.data?.id ?? "unknown";
      return {
        address: a.address,
        name: a.name,
        reserveUsd: num(a.reserve_in_usd),
        volume24h: num(a.volume_usd?.h24),
        priceChange24h: a.price_change_percentage?.h24
          ? parseFloat(a.price_change_percentage.h24)
          : null,
        dex: dexId,
        createdAt: a.pool_created_at,
      };
    });

    return NextResponse.json({ pools, capturedAt: new Date().toISOString() });
  } catch (err) {
    if (isPlanGated(err))
      return NextResponse.json({ error: "plan_gated" }, { status: 403 });
    console.error("[/api/trending-pools]", err);
    return NextResponse.json({ error: "fetch_failed", message: String(err) }, { status: 500 });
  }
}

export async function GET(...args: Parameters<typeof handleGET>) { return provenanceResponse(() => handleGET(...args)); }
