import { PublicKey } from "@solana/web3.js";
export function isSolanaAddress(value: string): boolean {
  try { return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value) && new PublicKey(value).toBase58() === value; } catch { return false; }
}
export function isCoinId(value: string) { return /^[a-z0-9-]{1,150}$/.test(value); }
