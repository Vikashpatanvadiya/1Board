import { isSolanaAddress } from "@/lib/validation";
import { NextRequest, NextResponse } from "next/server";
import { getHolderData } from "@/lib/solana/holders";
import { loadModuleSnapshot } from "@/lib/server/module-snapshot";
export const dynamic = "force-dynamic";
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  if (!isSolanaAddress(resolvedParams.id)) return NextResponse.json({ error: "invalid_mint" }, { status: 400 });
  try {
    const data = await loadModuleSnapshot(`holders:${resolvedParams.id}`, 300, async () => {
      const reading = await getHolderData(resolvedParams.id);
      if (reading.source !== "coingecko") throw new Error("CoinGecko holder reading unavailable");
      return reading;
    });
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "unavailable", message: "Holder data is unavailable from CoinGecko." }, { status: 503 }); }
}
