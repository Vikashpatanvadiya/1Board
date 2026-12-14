import type { Metadata } from "next";
import { ProductGuide } from "@/components/onboarding/ProductGuide";
import { ControlLanding } from "@/components/landing/ControlLanding";
export const metadata: Metadata = {
  title: { absolute: "Control | Look beyond the price" },
  description:
    "Understand smaller Solana markets before your next move. Discover tokens, inspect liquidity, test a position, and watch what changes. Powered by CoinGecko.",
  openGraph: {
    title: "Control | Look beyond the price",
    description:
      "A clearer view of Solana. Discover, inspect, and put your position in context.",
    type: "website",
  },
};
export default function LandingPage() {
  return (
    <ProductGuide>
      <ControlLanding />
    </ProductGuide>
  );
}
