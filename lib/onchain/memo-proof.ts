/** Computes the deterministic narrative proof hash. Transaction submission is explicit via wallet Actions. */
import type { SectorWow } from "@/lib/types";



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

/** Builds the proof hash without sending — useful for verification UI. */
export async function computeProofHash(note: string, sectors: SectorWow[]): Promise<string> {
  return sha256(note + serialiseStats(sectors));
}
