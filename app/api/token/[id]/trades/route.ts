import { isSolanaAddress } from "@/lib/validation";
import { NextResponse } from "next/server";
import { cgFetch, getPlan } from "@/lib/coingecko/client";
import type Coingecko from "@coingecko/coingecko-typescript";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  if (!isSolanaAddress(resolvedParams.id)) return NextResponse.json({ error: "Invalid mint" }, { status: 400 });
  if (getPlan() !== "pro") return NextResponse.json({ error: "Token trades require Analyst access or above." }, { status: 403 });
  try {
    const response = await cgFetch<Coingecko.Onchain.Networks.Tokens.TradeGetResponse>(`/onchain/networks/solana/tokens/${resolvedParams.id}/trades`, {}, { ttl: 10, staleOnError: false });
    return NextResponse.json({ trades: response.data, checkedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Trade feed unavailable; retrying automatically." }, { status: 503 }); }
}
