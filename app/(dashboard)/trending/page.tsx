"use client";

import { TrendingWidget } from "@/components/modules/market/TrendingWidget";
import { NewlyListedCoins } from "@/components/modules/market/NewlyListedCoins";
import { TrendingPools } from "@/components/modules/market/TrendingPools";

export default function TrendingPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Trending & New</h1>
        <p className="mt-1 max-w-2xl text-sm text-fg-soft">
          What the market is searching for right now — trending coins, NFTs and categories
          from CoinGecko&apos;s 24h signal, the latest newly listed tokens, and the hottest
          Solana pools by volume.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Trending: coins + NFTs + categories with tabs */}
        <TrendingWidget />

        {/* Newly listed coins */}
        <NewlyListedCoins limit={20} />
      </div>

      {/* Full-width trending Solana pools */}
      <TrendingPools />
    </div>
  );
}
