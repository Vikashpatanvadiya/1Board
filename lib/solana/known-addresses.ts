/**
 * Well-known Solana program and protocol addresses to exclude from
 * "real holder" concentration calculations.
 *
 * These wallets hold tokens as part of protocol mechanics, not as economic
 * stakeholders. Labelled for display in the Risk tab.
 */
export const KNOWN_ADDRESSES: Record<string, string> = {
  // Burn address
  "1nc1nerator11111111111111111111111111111111": "Burn Address",
  "11111111111111111111111111111111": "System Program",

  // Raydium
  "5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1": "Raydium Authority",
  "7YttLkHDoNj9wyDur5pM1ejNaAvT9X4eqaYcHQqtj2G5": "Raydium LP Vault",

  // Orca
  "9W959DqEETiGZocYWCQPaJ6sBmUzgfxXfqGeTEdp3aQP": "Orca Vault",

  // Meteora
  "Eo7WjKq67rjJQSZxS6z3YkapzY3eMj6Xy8X5EkzjB14": "Meteora Vault",

  // Pump.fun bonding curve programs
  "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBymtzvF": "Pump.fun Bonding Curve",
  "TSLvdd1pWpHVjahSpsvCXUbgwsL3JAcvokwaKt1eokM": "Pump.fun Migration",

  // Jupiter aggregator
  "JUP4Fb2cqiRUcaTHdrPC8h2gNsA2ETXiPDD33WcGuJB": "Jupiter v4",
  "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4": "Jupiter v6",
};

/** True when an address is a known program/LP/burn wallet. */
export function isKnownAddress(address: string): boolean {
  return address in KNOWN_ADDRESSES;
}

export function labelFor(address: string): string | null {
  return KNOWN_ADDRESSES[address] ?? null;
}
