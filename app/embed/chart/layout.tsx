import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Live Chart Embed — Solana Dashboard",
  description: "Embeddable live chart. Data by CoinGecko.",
  robots: { index: false },
};

/**
 * Chromeless layout for /embed/chart.
 * No dashboard nav, no footer — just the chart.
 * X-Frame-Options is NOT set so this route can be framed anywhere.
 */
export default function EmbedChartLayout({ children }: { children: React.ReactNode }) {
  return <div className="relative h-full w-full">{children}</div>;
}
