/**
 * On-chain Memo proof for weekly narrative summaries.
 *
 * Sends a Solana Memo transaction containing a JSON payload:
 *   { week, hash: SHA256(note + sorted_stats_json), timestamp }
 *
 * Requires SOLANA_MEMO_PAYER_SECRET_KEY (base58-encoded private key) to be set.
 * When the env var is absent the function is a no-op and returns null — the
 * dashboard still works; the on-chain badge simply shows "not yet anchored".
 *
 * Uses the native Web Crypto API (available in both Node 18+ and the Edge
 * runtime) so there is no extra crypto dependency.
 */

import type { SectorWow } from "@/lib/types";

const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
const DEFAULT_RPC = "https://api.mainnet-beta.solana.com";

export interface ProofInput {
  week: string;
  note: string;
  sectors: SectorWow[];
}

export interface ProofResult {
  txid: string;
  hash: string;
  week: string;
  timestamp: number;
}

/** SHA-256 of arbitrary UTF-8 text, returned as lowercase hex. */
async function sha256(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Stable serialisation for the stats used in the hash. */
function serialiseStats(sectors: SectorWow[]): string {
  const sorted = [...sectors]
    .sort((a, b) => a.sector.localeCompare(b.sector))
    .map((s) => ({
      sector: s.sector,
      cap_usd: s.marketCap,
      share: s.dominancePct,
      delta_share_pp: s.shareChange7dPp,
      delta_cap_pct: s.change7dPct,
    }));
  return JSON.stringify(sorted);
}

/**
 * Builds and sends a Memo transaction.
 * Returns the transaction signature or null when the payer key is missing.
 */
export async function sendMemoProof(input: ProofInput): Promise<ProofResult | null> {
  const payerSecretB58 = process.env.SOLANA_MEMO_PAYER_SECRET_KEY;
  if (!payerSecretB58) {
    console.info(
      "[memo-proof] SOLANA_MEMO_PAYER_SECRET_KEY not set — skipping on-chain proof"
    );
    return null;
  }

  // Lazy-import @solana/web3.js to avoid adding it to the client bundle.
  const { Connection, Transaction, TransactionInstruction, PublicKey, Keypair } =
    await import("@solana/web3.js");

  const bs58 = await import("bs58");

  const secretBytes = bs58.default.decode(payerSecretB58);
  const payer = Keypair.fromSecretKey(secretBytes);

  const statsJson = serialiseStats(input.sectors);
  const hash = await sha256(input.note + statsJson);
  const timestamp = Math.floor(Date.now() / 1000);

  const payload = JSON.stringify({ week: input.week, hash, timestamp });

  const instruction = new TransactionInstruction({
    keys: [],
    programId: new PublicKey(MEMO_PROGRAM_ID),
    data: Buffer.from(payload, "utf8"),
  });

  const rpc = process.env.SOLANA_RPC ?? DEFAULT_RPC;
  const connection = new Connection(rpc, "confirmed");

  const { blockhash, lastValidBlockHeight } =
    await connection.getLatestBlockhash();

  const tx = new Transaction({
    recentBlockhash: blockhash,
    feePayer: payer.publicKey,
  }).add(instruction);

  tx.sign(payer);
  const txid = await connection.sendRawTransaction(tx.serialize());
  await connection.confirmTransaction({ signature: txid, blockhash, lastValidBlockHeight }, "confirmed");

  console.info(`[memo-proof] Week ${input.week} anchored — tx ${txid}`);
  return { txid, hash, week: input.week, timestamp };
}

/** Builds the proof hash without sending — useful for verification UI. */
export async function computeProofHash(note: string, sectors: SectorWow[]): Promise<string> {
  return sha256(note + serialiseStats(sectors));
}
