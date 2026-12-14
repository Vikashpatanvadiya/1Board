import { NextResponse } from "next/server";
import { cgFetch } from "@/lib/coingecko/client";
import type { CgCoinDetail } from "@/lib/coingecko/types";
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("coin") ?? "";
  if (!/^[a-z0-9-]{1,150}$/.test(id)) return NextResponse.json({ error: "Invalid coin ID." }, { status: 400 });
  try {
    const detail = await cgFetch<CgCoinDetail>(`/coins/${id}`, { localization: false, tickers: false, market_data: false, community_data: false, developer_data: false }, { ttl: 3600 });
    const mint = detail.platforms?.solana;
    if (!mint || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) return NextResponse.json({ error: "No Solana mint supplied by CoinGecko." }, { status: 404 });
    return NextResponse.redirect(new URL(`/token/${mint}`, request.url));
  } catch { return NextResponse.json({ error: "CoinGecko mint lookup failed." }, { status: 503 }); }
}
