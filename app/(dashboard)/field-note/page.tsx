import { FieldNoteLive } from "@/components/modules/survival/FieldNoteLive";
import { readSurvival } from "@/lib/analytics/survival";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const study = await readSurvival();
  const rate = study?.overall.rates.find((item) => item.label === "7d" && item.sampleSize > 0);
  const description = rate && rate.pct !== null && rate.activePct !== null
    ? `At seven days, ${rate.pct}% retained liquidity and ${rate.activePct}% still traded in a sample of ${rate.sampleSize} Solana pools. Captured ${study!.meta.capturedAt.slice(0, 10)}. Data by CoinGecko.`
    : "An evidence-led study of liquidity and trading activity in sampled Solana pools. Data by CoinGecko.";
  return { title: "Solana pool survival | Field Note", description, openGraph: { title: "A pool can keep liquidity and stop trading", description } };
}

export default async function FieldNotePage() {
  return <FieldNoteLive initialStudy={await readSurvival()} />;
}
