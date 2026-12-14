/**
 * Deployer history — the differentiator feature.
 *
 * Finds who deployed a mint, then looks up every other token they launched,
 * classifying each as survivor / dead / unverified against the survival registry.
 *
 * Hard rule: never label a launch dead without evidence.
 * Hard rule: show "history may be incomplete" when pagination was capped.
 */
import { getDeployer, getPriorLaunches } from "./helius";
import { getPoolsMulti, MULTI_POOL_LIMIT } from "@/lib/coingecko/endpoints";
import { loadRegistry } from "@/lib/analytics/survival";
import { LIQUIDITY_FLOOR_USD } from "@/lib/analytics/survival";
import { computeTrustRatio } from "@/lib/analytics/verdict";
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

export async function getDeployerHistory(mint: string): Promise<DeployerResult> {
  // 1. Find deployer wallet
  const { deployer, deployedAt, source } = await getDeployer(mint);

  if (!deployer) {
    // For high-volume established tokens (BONK, SOL, USDC), signature
    // pagination budget cannot reach genesis. Report honestly.
    const reason = source === "unknown"
      ? "Deployer could not be identified. For established tokens with years of transaction history, the creation transaction is unreachable within the pagination budget. This is not a warning."
      : "Deployer wallet could not be determined from on-chain data.";

    return {
      history: {
        address: null,
        priorLaunches: 0,
        survivors: 0,
        deadWithin7d: 0,
        unverified: 0,
        trustRatio: null,
        status: "unknown",
        reason,
      },
      launches: [],
      incomplete: false,
    };
  }

  // 2. Get prior launches
  const priorMints = await getPriorLaunches(deployer);
  // Exclude the current token
  const others = priorMints.filter((l) => l.mint !== mint);

  if (others.length === 0) {
    // Before claiming "first launch", check the deployer source.
    // A DAS metadata authority wallet may control many tokens not indexed
    // by DAS searchAssets. Only claim "first launch" for fee-payer-based
    // deployers where we have higher confidence.
    const { source: deployerSource } = await getDeployer(mint);
    const isCertain = deployerSource === "fee-payer-earliest";

    return {
      history: {
        address: deployer,
        priorLaunches: 0,
        survivors: 0,
        deadWithin7d: 0,
        unverified: 0,
        trustRatio: null,
        status: isCertain ? "first_launch" : "known",
        reason: isCertain
          ? "First launch by this deployer. No history to judge."
          : `Deployer authority: ${deployer.slice(0, 6)}…${deployer.slice(-6)}. No prior launches found in DAS index — history may be incomplete for this authority type.`,
      },
      launches: [],
      incomplete: false,
    };
  }

  // 3. Load the survival registry — free, no API calls
  const registry = await loadRegistry();
  const registryAddresses = new Set(
    Object.values(registry.pools).map((p) => p.baseTokenAddress.toLowerCase())
  );

  // 4. Classify each prior launch
  const launches: PriorLaunchResult[] = [];

  for (const prior of others.slice(0, 100)) {
    const inRegistry = registryAddresses.has(prior.mint.toLowerCase());

    if (inRegistry) {
      const trackedPool = Object.values(registry.pools).find(
        (p) => p.baseTokenAddress.toLowerCase() === prior.mint.toLowerCase()
      );

      if (trackedPool) {
        const last = trackedPool.observations[trackedPool.observations.length - 1];
        const ageMinutes = last
          ? (Date.parse(last.at) - Date.parse(trackedPool.createdAt)) / 60_000
          : 0;

        // Survivor: pool alive at 30d+ with retention > 50%
        const isOld = ageMinutes > 30 * 24 * 60;
        const retention = trackedPool.initialReserveUsd > 0
          ? (last?.reserveUsd ?? 0) / trackedPool.initialReserveUsd
          : 0;

        if (isOld && retention > 0.5) {
          launches.push({
            mint: prior.mint,
            name: prior.name ?? trackedPool.name,
            symbol: prior.symbol ?? trackedPool.symbol,
            classification: "survivor",
            reason: `Pool alive at ${Math.round(ageMinutes / 1440)}d with ${Math.round(retention * 100)}% liquidity retained.`,
          });
          continue;
        }

        // Dead: liquidity < 5% of peak within 7d of launch
        if (ageMinutes <= 7 * 24 * 60 && retention < 0.05) {
          launches.push({
            mint: prior.mint,
            name: prior.name ?? trackedPool.name,
            symbol: prior.symbol ?? trackedPool.symbol,
            classification: "dead",
            reason: `Liquidity dropped to ${Math.round(retention * 100)}% of peak within 7 days.`,
          });
          continue;
        }
      }
    }

    // Unverified — not enough data
    launches.push({
      mint: prior.mint,
      name: prior.name,
      symbol: prior.symbol,
      classification: "unverified",
      reason: "Not enough on-chain data to classify.",
    });
  }

  const survivors = launches.filter((l) => l.classification === "survivor").length;
  const dead = launches.filter((l) => l.classification === "dead").length;
  const unverified = launches.filter((l) => l.classification === "unverified").length;
  const classified = survivors + dead;
  const trustRatio = computeTrustRatio(survivors, classified);

  const deployerSummary = `Deployer ${deployer.slice(0, 4)}…${deployer.slice(-4)}: ${others.length} prior launch${others.length === 1 ? "" : "es"}, ${dead} dead within 7d, ${survivors} survivor${survivors === 1 ? "" : "s"}.`;

  return {
    history: {
      address: deployer,
      priorLaunches: others.length,
      survivors,
      deadWithin7d: dead,
      unverified,
      trustRatio,
      status: "known",
      reason: trustRatio === null
        ? `${others.length} prior launch${others.length === 1 ? "" : "es"} found, but fewer than 3 are classified. Not enough data for a trust ratio.`
        : deployerSummary,
    },
    launches,
    incomplete: others.length >= 100,
  };
}
