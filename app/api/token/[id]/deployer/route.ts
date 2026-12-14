import { NextRequest, NextResponse } from "next/server";
import { readSnapshot, writeSnapshot } from "@/lib/store";
import { getDeployerHistory } from "@/lib/solana/deployer";
import type { DeployerResult } from "@/lib/solana/deployer";

export const dynamic = "force-dynamic";
const TTL_MS = 86_400_000; // 24h

function key(mint: string) { return `deployer:${mint}`; }

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const mint = params.id;
  const cached = await readSnapshot<DeployerResult>(key(mint));
  if (cached) return NextResponse.json(cached);
  try {
    const data = await getDeployerHistory(mint);
    await writeSnapshot(key(mint), data);
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: "unavailable", message: String(err) }, { status: 503 });
  }
}
