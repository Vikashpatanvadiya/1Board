import { Connection, PublicKey } from "@solana/web3.js";
import { rpcEndpoint } from "@/lib/server/actions";
import { matchesMemo } from "@/lib/onchain/verify-memo";
import { NextResponse } from "next/server";
import { readNarrativesHistory } from "@/lib/analytics/narratives";

export const dynamic = "force-dynamic";

/**
 * GET /api/narratives/verify/[week]
 * Returns the memo txid and proof hash for a given ISO week (e.g. 2024-W45).
 * Used by the on-chain verification UI.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ week: string }> }
) {
  const { week } = await params;
  if (!/^\d{4}-W\d{2}$/.test(week)) return NextResponse.json({ error: "Invalid week" }, { status: 400 });
  const history = await readNarrativesHistory();
  const entry = history.weeks.find((w) => w.week === week);

  if (!entry) {
    return NextResponse.json(
      { error: "not_found", message: `No data for week ${week}` },
      { status: 404 }
    );
  }

  let verified = false;
  let verification = !entry.memoTxid ? "not_anchored" : !entry.expectedProofHash ? "legacy_proof_missing_preimage" : "unverified";
  if (entry.memoTxid && entry.expectedProofHash) {
    try {
      const connection = new Connection(rpcEndpoint(), "confirmed");
      const tx = await connection.getParsedTransaction(entry.memoTxid, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
      verified = !!tx && !tx.meta?.err && tx.transaction.message.instructions.some(instruction =>
        instruction.programId.equals(new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr")) &&
        "parsed" in instruction && typeof instruction.parsed === "string" && matchesMemo(instruction.parsed, week, entry.expectedProofHash!)
      );
      verification = verified ? "verified_memo_content" : "content_mismatch_or_unconfirmed";
    } catch { verification = "rpc_unavailable"; }
  }
  return NextResponse.json({
    verified, verification, expectedHash: entry.expectedProofHash ?? null,
    week: entry.week,
    capturedAt: entry.capturedAt,
    memoTxid: entry.memoTxid,
    solscanUrl: entry.memoTxid
      ? `https://solscan.io/tx/${entry.memoTxid}`
      : null,
    dominantSector: entry.dominantSector,
    rotationScore: entry.rotationScore,
  });
}
