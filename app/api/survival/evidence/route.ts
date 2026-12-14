import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { CHECKPOINTS, loadRegistry, readSurvival } from "@/lib/analytics/survival";
import type { CheckpointLabel } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requested = new URL(request.url).searchParams.get("checkpoint") ?? "7d";
  const checkpoint = CHECKPOINTS.find((item) => item.label === requested);
  if (!checkpoint) return NextResponse.json({ error: "invalid_checkpoint" }, { status: 400 });

  const [registry, study] = await Promise.all([loadRegistry(), readSurvival()]);
  if (!study || Object.keys(registry.pools).length === 0) return NextResponse.json({ error: "no_cohort" }, { status: 404 });

  const observations = Object.values(registry.pools).flatMap((pool) => {
    const observation = pool.observations
      .filter((item) => item.quality !== "legacy_zero_unverified" && item.ageMinutes >= checkpoint.minutes && item.ageMinutes <= checkpoint.minutes * 1.25)
      .sort((a, b) => a.ageMinutes - b.ageMinutes)[0];
    return observation ? [{ address: pool.address, launchpad: pool.dex, createdAt: pool.createdAt,
      observedAt: observation.at, ageMinutes: observation.ageMinutes, reserveUsd: observation.reserveUsd,
      volume24hUsd: observation.volume24hUsd }] : [];
  }).sort((a, b) => a.address.localeCompare(b.address));

  const liquiditySurvivors = observations.filter((item) => item.reserveUsd >= study.meta.liquidityFloorUsd).length;
  const activePools = observations.filter((item) => item.volume24hUsd >= study.meta.activityFloorUsd).length;
  const sha256 = createHash("sha256").update(JSON.stringify(observations)).digest("hex");

  return NextResponse.json({
    source: "CoinGecko onchain pool snapshots",
    capturedAt: study.meta.capturedAt,
    checkpoint: requested as CheckpointLabel,
    method: "Earliest observation at or after the target age and within 125% of it; sampled forward from new_pools.",
    liquidityFloorUsd: study.meta.liquidityFloorUsd,
    activityFloorUsd: study.meta.activityFloorUsd,
    sampleSize: observations.length,
    liquiditySurvivors,
    activePools,
    liquidityPct: observations.length ? Math.round(liquiditySurvivors / observations.length * 1000) / 10 : null,
    activePct: observations.length ? Math.round(activePools / observations.length * 1000) / 10 : null,
    sha256,
    onchainAnchor: null,
    observations,
  });
}
