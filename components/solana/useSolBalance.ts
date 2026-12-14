"use client";

import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";

export interface SolBalance {
  sol: number | null;
  loading: boolean;
  error: string | null;
}

/**
 * Reads the connected wallet's SOL balance straight from a Solana RPC node —
 * onchain state, not an indexed API.
 */
export function useSolBalance(): SolBalance {
  const { connection } = useConnection();
  const { publicKey } = useWallet();

  const [sol, setSol] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!publicKey) {
      setSol(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    connection
      .getBalance(publicKey)
      .then((lamports) => {
        if (cancelled) return;
        setSol(lamports / LAMPORTS_PER_SOL);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        // The public mainnet endpoint rate-limits aggressively; say so plainly
        // rather than rendering a zero balance.
        setError(
          err instanceof Error
            ? err.message
            : "Could not read balance from the RPC endpoint"
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [connection, publicKey]);

  return { sol, loading, error };
}
