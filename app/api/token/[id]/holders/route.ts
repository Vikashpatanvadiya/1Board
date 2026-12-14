import { NextRequest, NextResponse } from "next/server";
import { readSnapshot, writeSnapshot } from "@/lib/store";
import { getHolderData } from "@/lib/solana/holders";
import type { HolderData } from "@/lib/solana/holders";

export const dynamic = "force-dynamic";
const TTL_MS = 3_600_000; // 1h

function key(mint: string) { return `holders:${mint}`; }

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const mint = params.id;
  const cached = await readSnapshot<HolderData>(key(mint));
  if (cached && Date.now() - Date.parse(cached.capturedAt) < TTL_MS) {
    return NextResponse.json(cached);
  }
  try {
    const data = await getHolderData(mint);
    await writeSnapshot(key(mint), data);
    return NextResponse.json(data);
  } catch (err) {
    if (cached) return NextResponse.json(cached);
    return NextResponse.json({ error: "unavailable", message: String(err) }, { status: 503 });
  }
}
