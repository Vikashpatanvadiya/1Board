import type { Metadata } from "next";
import "./globals.css";
import { AgentationToolbar } from "./AgentationToolbar";

export const metadata: Metadata = {
  title: "Solana Dashboard",
  description:
    "Solana analytics: launchpad survival, narrative rotation, live chart embeds, treasury risk, and daily AI recaps.",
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
