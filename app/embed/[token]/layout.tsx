import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Solana Chart Embed",
  description: "Embeddable Solana price chart. Data by CoinGecko.",
  robots: { index: false },
};

/**
 * Chromeless wrapper for the embeddable chart.
 *
 * Deliberately renders no <html>/<body>: this is a nested layout under the root
 * layout, and declaring a second document shell made React hydrate the body
 * with conflicting classes.
 */
export default function EmbedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="relative h-full w-full">{children}</div>;
}
