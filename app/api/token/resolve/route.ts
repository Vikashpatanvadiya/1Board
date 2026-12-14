import { isSolanaAddress } from "@/lib/validation";
/**
 * GET /api/token/resolve?mint=<address>
 *
 * Validates a Solana mint address, finds its CoinGecko coin ID and checks
 * whether on-chain pools exist. Called by GlobalSearch before routing.
 */
import { NextRequest, NextResponse } from "next/server";
import { getTokenByContract, getTokenPools } from "@/lib/coingecko/endpoints";
import { CoinGeckoError } from "@/lib/coingecko/client";
import type { ResolveResult } from "@/lib/types/terminal";

export const dynamic = "force-dynamic";

/** Solana base58 mint address: 32–44 chars, no 0/O/I/l */
const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function GET(req: NextRequest) {
  const mint = req.nextUrl.searchParams.get("mint")?.trim() ?? "";

  if (!isSolanaAddress(mint)) {
    return NextResponse.json(
      { error: "invalid_mint", message: "That does not look like a Solana mint address." },
      { status: 400 }
    );
  }

  let coinId: string | null = null;
  let name: string | null = null;
  let symbol: string | null = null;
  let logoUrl: string | null = null;

  // Try to resolve via CoinGecko coin listing
  try {
    const detail = await getTokenByContract(mint);
    coinId = detail.id;
    name = detail.name;
    symbol = detail.symbol?.toUpperCase() ?? null;
    logoUrl = detail.image?.large ?? detail.image?.small ?? null;
  } catch (err) {
    if (err instanceof CoinGeckoError && err.status !== 404) {
      // Not a 404 → real failure, but we still try pools
      console.warn("[resolve] CoinGecko contract lookup failed:", err.message);
    }
    // 404 → token is not listed on CoinGecko, that's fine
  }

  // Check for on-chain pools regardless
  let hasPools = false;
  try {
    const pools = await getTokenPools(mint, 1); // just page 1 to check existence
    hasPools = (pools.data?.length ?? 0) > 0;
  } catch {
    return NextResponse.json({ error: "upstream_unavailable", message: "Pool lookup failed. Mint validity cannot be assessed from this response." }, { status: 503 });
  }

  const result: ResolveResult = { mint, coinId, hasPools, name, symbol, logoUrl };
  return NextResponse.json(result);
}
