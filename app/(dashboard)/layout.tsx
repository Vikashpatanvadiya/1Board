"use client";

import { ProductGuide } from "@/components/onboarding/ProductGuide";
import { useEffect, useState } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { LiveMarketStrip } from "@/components/layout/LiveMarketStrip";
import { SourceWarnings } from "@/components/layout/SourceWarnings";
import { ModuleFreshness } from "@/components/layout/ModuleFreshness";
import { WalletWelcome } from "@/components/solana/WalletWelcome";
import { SolanaWalletProvider } from "@/components/solana/WalletProvider";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [embedded, setEmbedded] = useState(false);
  useEffect(() => {
    setEmbedded(window.self !== window.top);
  }, []);

  return (
    <SolanaWalletProvider>
      <ProductGuide>
        <WalletWelcome />
        <div className="flex min-h-screen">
          {!embedded && <Sidebar open={open} onClose={() => setOpen(false)} />}
          <div className="flex min-w-0 flex-1 flex-col">
            {!embedded && <Header open={open} onMenu={() => setOpen(true)} />}
            {!embedded && <LiveMarketStrip />}
            <SourceWarnings />
            <main
              className={
                embedded
                  ? "control-main w-full min-w-0 flex-1 p-4"
                  : "mx-auto w-full control-main max-w-[1440px] flex-1 px-4 py-6 md:px-8 md:py-8"
              }
            >
              <ModuleFreshness />
              {children}
            </main>
            {!embedded && (
              <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-5 text-xs text-fg-faint md:px-8">
                <span>^ Control · A clearer view of Solana.</span>
                <span>
                  <a
                    href="https://www.coingecko.com/en/api"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-fg"
                  >
                    Data by CoinGecko
                  </a>{" "}
                  · Research, not financial advice.
                </span>
              </footer>
            )}
          </div>
        </div>
      </ProductGuide>
    </SolanaWalletProvider>
  );
}
