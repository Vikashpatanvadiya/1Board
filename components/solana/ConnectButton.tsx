"use client";

import dynamic from "next/dynamic";

/**
 * The adapter's button touches `window` during render, so it must not be
 * server-rendered.
 */
export const ConnectButton = dynamic(
  async () =>
    (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton,
  {
    ssr: false,
    loading: () => (
      <div className="h-9 w-32 animate-pulse rounded-lg bg-[var(--bg-elevated)]" />
    ),
  }
);
