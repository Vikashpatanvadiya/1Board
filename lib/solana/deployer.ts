import type { DeployerHistory } from "@/lib/types/terminal";

export interface PriorLaunchResult {
  mint: string;
  name: string | null;
  symbol: string | null;
  classification: "survivor" | "dead" | "unverified";
  reason: string;
}

export interface DeployerResult {
  history: DeployerHistory;
  launches: PriorLaunchResult[];
  incomplete: boolean;
}

export async function getDeployerHistory(_mint: string): Promise<DeployerResult> {
  return { history: { address: null, priorLaunches: 0, survivors: 0, deadWithin7d: 0, unverified: 0, trustRatio: null, status: "unknown", reason: "Deployer provenance is unavailable from the CoinGecko endpoints used by Control." }, launches: [], incomplete: true };
}
