"use client";

import { useMemo } from "react";
import {
  ConnectionProvider,
  WalletProvider as BaseWalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import "@solana/wallet-adapter-react-ui/styles.css";

/**
 * Solana wallet context.
 *
 * `wallets` is intentionally empty: every current wallet (Phantom, Solflare,
 * Backpack…) registers through the Wallet Standard, so the adapter discovers
 * them without bundling an adapter package per wallet.
 *
 * The RPC endpoint is configurable because the public mainnet endpoint is
 * heavily rate-limited — set NEXT_PUBLIC_SOLANA_RPC to a real provider before
 * demoing.
 */
const autoConnectOutsidePreview = async () => window.self === window.top;

export function SolanaWalletProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const endpoint = useMemo(
    () =>
      process.env.NEXT_PUBLIC_SOLANA_RPC ||
      "https://api.mainnet-beta.solana.com",
    [],
  );

  return (
    <ConnectionProvider endpoint={endpoint}>
      <BaseWalletProvider
        wallets={[]}
        autoConnect={autoConnectOutsidePreview}
      >
        <WalletModalProvider>{children}</WalletModalProvider>
      </BaseWalletProvider>
    </ConnectionProvider>
  );
}
