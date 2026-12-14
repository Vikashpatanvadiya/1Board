"use client";

import { useState } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { LiveMarketStrip } from "@/components/layout/LiveMarketStrip";
import { SourceWarnings } from "@/components/layout/SourceWarnings";
import { ModuleFreshness } from "@/components/layout/ModuleFreshness";
import { SolanaWalletProvider } from "@/components/solana/WalletProvider";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <SolanaWalletProvider>
    <div className="flex min-h-screen">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onMenu={() => setOpen(true)} />
        <LiveMarketStrip />
        <SourceWarnings />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 md:px-6">
          <ModuleFreshness />
          {children}
        </main>
        <footer className="border-t border-line px-4 py-5 text-center text-xs leading-5 text-fg-faint md:px-6">
          <p>
            Powered by{" "}
            <a
              className="text-gold hover:underline"
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noreferrer"
            >
              CoinGecko API
            </a>
            {" "}· Solana market data via CoinGecko · Sector definitions and survival methodology are this project&apos;s own.
          </p>
          <p className="mt-1">
            Not financial advice. All scores are deterministic from public data.
          </p>
        </footer>
      </div>
    </div>
    </SolanaWalletProvider>
  );
}
