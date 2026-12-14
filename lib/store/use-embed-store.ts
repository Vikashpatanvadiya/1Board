import { create } from "zustand";
import type { Timeframe, EmbedChartType } from "@/lib/chart-types";

/** A widget points either at a CoinGecko coin or at a Solana DEX pool. */
export type EmbedTargetKind = "coin" | "pool";

interface EmbedState {
  kind: EmbedTargetKind;
  /** Coin id ("solana") or pool address, depending on `kind`. */
  target: string;
  /** Legacy display type for the builder preview only (candlestick vs line). */
  chartType: "price" | "candlestick";
  /** The semantic chart type for the new embed system. */
  embedChartType: EmbedChartType;
  timeframe: Timeframe;
  theme: "dark" | "light" | "transparent";
  height: number;
  showVolume: boolean;
  set: (partial: Partial<Omit<EmbedState, "set">>) => void;
}

export const useEmbedStore = create<EmbedState>((set) => ({
  kind: "coin",
  target: "solana",
  chartType: "candlestick",
  embedChartType: "price",
  timeframe: "7d",
  theme: "dark",
  height: 400,
  showVolume: true,
  set: (partial) => set(partial),
}));
