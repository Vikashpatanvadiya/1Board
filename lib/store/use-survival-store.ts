import { create } from "zustand";

interface SurvivalState {
  selectedPool: string | null;
  drawerOpen: boolean;
  openDrawer: (poolId: string) => void;
  closeDrawer: () => void;
}

export const useSurvivalStore = create<SurvivalState>((set) => ({
  selectedPool: null,
  drawerOpen: false,
  openDrawer: (poolId) => set({ selectedPool: poolId, drawerOpen: true }),
  closeDrawer: () => set({ drawerOpen: false }),
}));
