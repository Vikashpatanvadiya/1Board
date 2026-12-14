import type { Metadata } from "next";
import "./globals.css";
import { AgentationToolbar } from "./AgentationToolbar";

export const metadata: Metadata = {
  title: { default: "Control | Understand the market", template: "%s | Control" },
  description:
    "Discover Solana markets, understand liquidity, and test a position before you decide. Live analytics powered by CoinGecko.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-base font-sans text-fg antialiased">
        {children}
        <AgentationToolbar />
      </body>
    </html>
  );
}
