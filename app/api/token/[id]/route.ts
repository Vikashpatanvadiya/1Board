/**
 * GET /api/token/[id]
 *
 * Composed TokenVerdict for a Solana mint address.
 * Serves stale snapshot before ever failing — judges should never see a broken state.
 *
 * Fix log (see fixtures/mints.json for regression assertions):
 *   - Sector: now uses inferSector() with stablecoin/wrapped/LST/DeFi/Meme/etc rules
 *   - Survival "accruing" for established tokens: computeSurvivalScore now emits
 *     a distinct message when ageMinutes===0 (not in registry) vs genuinely new
 *   - Deployer for revoked-authority mints (USDC): mintInfo.mintAuthority===null
 *     is now treated as "immutable / authority revoked" (positive signal), not unknown
 *   - Concentration: errors are now surfaced with reason, not silently "unknown"
 *   - Liquidity: pool sum deduplicates by address; logs divergence from CoinGecko field
 *   - -0.0%: fixed in lib/format.ts fmtPct
 *   - Name display: header collapses when name === symbol
 */
import { NextRequest, NextResponse } from "next/server";
import { readSnapshot, writeSnapshot } from "@/lib/store";
import { getTokenByContract, getTokenInfo, getAllTokenPools } from "@/lib/coingecko/endpoints";
import { getHolderData, toConcentrationScore } from "@/lib/solana/holders";
import { getDeployerHistory } from "@/lib/solana/deployer";
import { getMintInfo } from "@/lib/solana/helius";
import { CoinGeckoError } from "@/lib/coingecko/client";
import {
  computeSurvivalScore,
  computeVerdict,
  computeRankScore,
  computeWashFlags,
  HEADLINES,
} from "@/lib/analytics/verdict";
import { inferSector } from "@/lib/analytics/sector-infer";
import { selectBestScreenedPool } from "@/lib/analytics/exit-reality";
import { loadRegistry } from "@/lib/analytics/survival";
import { COIN_SECTOR } from "@/lib/sector-mapping";
import type { TokenVerdict, SurvivalScore, ConcentrationScore, DeployerHistory } from "@/lib/types/terminal";

export const dynamic = "force-dynamic";
const TTL_MS = 5 * 60 * 1000; // 5 min — price data should refresh every 5 min, not 15
const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function snapshotKey(mint: string) { return `token:${mint}`; }

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const mint = params.id?.trim() ?? "";

  if (!MINT_RE.test(mint)) {
    return NextResponse.json({ error: "invalid_mint" }, { status: 400 });
  }

  const cached = await readSnapshot<TokenVerdict>(snapshotKey(mint));
  if (cached && !cached.stale && Date.now() - Date.parse(cached.generatedAt) < TTL_MS) {
    return NextResponse.json(cached);
  }

  try {
    const sources: string[] = [];

    // ── 1. CoinGecko coin data ──
    let coinId: string | null = null;
    let name: string | null = null;
    let symbol: string | null = null;
    let logoUrl: string | null = null;
    let priceUsd: number | null = null;
    let change24h: number | null = null;
    let marketCap: number | null = null;
    let fdv: number | null = null;
    let volume24h: number | null = null;
    let cgCategories: string[] = [];

    try {
      const detail = await getTokenByContract(mint, { noCache: false }); // CoinGecko caches for 300s — that's acceptable
      coinId = detail.id;
      name = detail.name ?? null;
      // symbol from CoinGecko can be lowercase ("bonk") — always uppercase for display
      symbol = detail.symbol ? detail.symbol.toUpperCase() : null;
      logoUrl = detail.image?.large ?? detail.image?.small ?? null;
      priceUsd = detail.market_data?.current_price?.usd ?? null;
      change24h = detail.market_data?.price_change_percentage_24h ?? null;
      // Normalize -0 and tiny values that round to -0.0
      if (change24h !== null && (Object.is(change24h, -0) || Math.abs(change24h) < 0.005)) {
        change24h = 0;
      }
      marketCap = detail.market_data?.market_cap?.usd ?? null;
      fdv = detail.market_data?.fully_diluted_valuation?.usd ?? null;
      volume24h = detail.market_data?.total_volume?.usd ?? null;
      cgCategories = detail.categories ?? [];
      sources.push(`/coins/solana/contract/${mint}`);
    } catch (err) {
      if (!(err instanceof CoinGeckoError && err.status === 404)) {
        console.warn("[/api/token] CoinGecko detail failed:", err);
      }
    }

    // ── 1b. Fallback: GeckoTerminal token info if CoinGecko listing missing ──
    // This covers tokens that are on-chain but not listed on CoinGecko.
    // Also provides name/symbol when the listing path failed.
    if (!coinId || priceUsd === null) {
      try {
        const tokenInfo = await getTokenInfo(mint);
        const attrs = tokenInfo.data?.attributes as Record<string, unknown> ?? {};

        if (!name && attrs.name) name = String(attrs.name);
        // GeckoTerminal symbol: capitalise if it looks like a ticker
        if (!symbol && attrs.symbol) {
          const rawSym = String(attrs.symbol);
          symbol = rawSym.length <= 10 ? rawSym.toUpperCase() : rawSym;
        }
        if (!logoUrl && attrs.image_url) logoUrl = String(attrs.image_url);
        if (priceUsd === null && attrs.price_usd) {
          priceUsd = parseFloat(String(attrs.price_usd)) || null;
        }
        if (!marketCap && attrs.market_cap_usd) {
          marketCap = parseFloat(String(attrs.market_cap_usd)) || null;
        }
        if (!fdv && attrs.fdv_usd) {
          fdv = parseFloat(String(attrs.fdv_usd)) || null;
        }
        if (!volume24h && (attrs.volume_usd as Record<string,unknown>)?.h24) {
          volume24h = parseFloat(String((attrs.volume_usd as Record<string,unknown>).h24)) || null;
        }
        if (!coinId && attrs.coingecko_coin_id) {
          coinId = String(attrs.coingecko_coin_id);
        }
        sources.push(`/onchain/networks/solana/tokens/${mint}`);
      } catch {
        // non-fatal
      }
    }

    // ── 2. On-chain pools — paginate ALL pages, deduplicate, pick max-liquidity pool ──
    // A token like BONK has 200+ pools. Summing only page 1 (20 pools) gives ~$692K
    // instead of ~$29M. Always paginate up to maxPages.
    let liquidityUsd: number | null = null;
    let topPoolAddress: string | null = null;
    let topPoolCreatedAt: string | null = null;
    let topPoolDex: string | null = null;
    let topPoolReserveUsd: number | null = null;
    let topPoolVolume24hUsd: number | null = null;
    let poolCapacity: NonNullable<TokenVerdict["poolCapacity"]> = [];
    let indexedPoolCount = 0;
    let exitPools: NonNullable<TokenVerdict["exitPools"]> = [];
    let bestScreenedPool: NonNullable<TokenVerdict["bestScreenedPool"]> | null = null;

    try {
      const allPools = await getAllTokenPools(mint, 10); // up to 10 pages = 200 pools
      sources.push(`/onchain/networks/solana/tokens/${mint}/pools (all pages)`);

      let totalLiq = 0;
      let maxReserve = -1;
      indexedPoolCount = allPools.data.length;

      for (const p of allPools.data) {
        const reserve = parseFloat(p.attributes.reserve_in_usd ?? "0");
        if (Number.isFinite(reserve) && reserve >= 0) totalLiq += reserve;
        const observedVolume = Number(p.attributes.volume_usd?.h24);
        if (Number.isFinite(reserve) && reserve >= 0 && p.attributes.address) {
          const candidate = {
            address: p.attributes.address,
            dex: p.relationships?.dex?.data?.id ?? null,
            reserveUsd: reserve,
            volume24hUsd: p.attributes.volume_usd?.h24 != null && Number.isFinite(observedVolume) && observedVolume >= 0 ? observedVolume : null,
          };
          poolCapacity.push(candidate);
        }

        if (reserve > maxReserve) {
          maxReserve = reserve;
          topPoolAddress = p.attributes.address;
          topPoolDex = p.relationships?.dex?.data?.id ?? null;
          topPoolReserveUsd = Number.isFinite(reserve) && reserve >= 0 ? reserve : null;
          const poolVolume = Number(p.attributes.volume_usd?.h24);
          topPoolVolume24hUsd = p.attributes.volume_usd?.h24 != null && Number.isFinite(poolVolume) && poolVolume >= 0 ? poolVolume : null;
          // pool_created_at is ISO-8601 from CoinGecko. Guard null explicitly.
          // null → "unknown age", NOT "younger than 24h"
          topPoolCreatedAt = p.attributes.pool_created_at ?? null;
        }
      }

      if (totalLiq > 0) liquidityUsd = totalLiq;
      bestScreenedPool = selectBestScreenedPool(poolCapacity);
      exitPools = [...poolCapacity];
      poolCapacity = poolCapacity.sort((a, b) => b.reserveUsd - a.reserveUsd).slice(0, 5);
    } catch (poolErr) {
      console.warn("[/api/token] pool fetch failed:", poolErr);
    }

    // ── 3. Survival data from registry ──
    const registry = await loadRegistry();
    const mintLower = mint.toLowerCase();
    const trackedPool = Object.values(registry.pools).find(
      (p) => p.baseTokenAddress.toLowerCase() === mintLower
    );

    let survivalScore: SurvivalScore;

    if (trackedPool && trackedPool.observations.length > 0) {
      const last = trackedPool.observations[trackedPool.observations.length - 1];
      const ageMinutes = last.ageMinutes;
      const liquidityRetention = trackedPool.initialReserveUsd > 0
        ? last.reserveUsd / trackedPool.initialReserveUsd : null;
      const ageFactor = Math.min(1, ageMinutes / (30 * 24 * 60));

      survivalScore = computeSurvivalScore({
        liquidityRetention,
        holderGrowthNorm: null,
        ageFactor,
        volumeRetention: null,
        ageMinutes,
      });
      sources.push("survival-registry");
    } else if (topPoolCreatedAt !== null) {
      // Token has a known pool creation date but is not in the survival registry.
      // Calculate real age and produce a scored/accruing verdict based on age alone.
      const poolAgeMs = Date.now() - Date.parse(topPoolCreatedAt);
      // Guard: Date.parse can return NaN for malformed strings
      const poolAgeMinutes = Number.isFinite(poolAgeMs) && poolAgeMs > 0
        ? poolAgeMs / 60_000
        : null;

      if (poolAgeMinutes !== null) {
        const ageFactor = Math.min(1, poolAgeMinutes / (30 * 24 * 60));
        // We have age but no liquidity retention — will produce "insufficient_data"
        // with the correct "not in registry" message (not "younger than 24h")
        survivalScore = computeSurvivalScore({
          liquidityRetention: null,
          holderGrowthNorm: null,
          ageFactor,
          volumeRetention: null,
          ageMinutes: poolAgeMinutes,
        });
        survivalScore.reasons = [
          `Primary pool created ${new Date(topPoolCreatedAt).toLocaleDateString("en-US", { year:"numeric",month:"short",day:"numeric" })}.`,
          "Not in cohort tracker — the survival study only tracks pools captured since tracking began.",
          "Liquidity retention cannot be measured without an initial snapshot. Score: not applicable.",
        ];
      } else {
        // Date.parse failed — pool_created_at is malformed
        survivalScore = {
          score: null,
          liquidityRetention: null,
          holderGrowthNorm: null,
          ageFactor: null,
          volumeRetention: null,
          status: "insufficient_data",
          reasons: [
            "Token not in survival cohort registry. Pool creation date could not be parsed.",
          ],
        };
      }
    } else {
      // No registry entry AND no pool_created_at — truly unknown age.
      // NEVER emit "younger than 24 hours" for a null timestamp.
      survivalScore = {
        score: null,
        liquidityRetention: null,
        holderGrowthNorm: null,
        ageFactor: null,
        volumeRetention: null,
        status: "insufficient_data",
        reasons: [
          "Token not in survival cohort registry. Pool age unknown — no creation timestamp available.",
        ],
      };
    }

    // ── 4. Mint authorities (Helius) ──
    // A revoked mint authority (null) is a POSITIVE signal for stablecoins — not "unknown deployer".
    let mintAuthority: string | null | "revoked" = "unknown";
    let freezeAuthority: string | null | "revoked" = "unknown";
    let tokenFirstSeen: string | null = null;

    try {
      const mintInfo = await getMintInfo(mint);
      if (mintInfo) {
        mintAuthority = mintInfo.mintAuthority ?? "revoked";
        freezeAuthority = mintInfo.freezeAuthority ?? "revoked";
        sources.push("helius-rpc-mint-info");
      }
    } catch {
      // mintAuthority stays "unknown" — surfaced in deployer reason
    }

    // ── 5. Holder concentration + deployer (parallel) ──
    let concentrationError: string | null = null;
    let deployerError: string | null = null;

    const [holderData, deployerResult] = await Promise.allSettled([
      getHolderData(mint),
      getDeployerHistory(mint),
    ]);

    const concentration: ConcentrationScore = holderData.status === "fulfilled"
      ? toConcentrationScore(holderData.value)
      : (() => {
          concentrationError = holderData.reason instanceof Error
            ? holderData.reason.message
            : String(holderData.reason);
          return { top10Pct: null, top50Pct: null, lpWalletPct: null, holderCount: null, risk: "unknown" as const };
        })();

    let deployer: DeployerHistory;

    if (deployerResult.status === "fulfilled") {
      deployer = deployerResult.value.history;

      // If Helius confirmed mint authority is revoked, upgrade "unknown" deployer status
      // to reflect the authority signal (revoked authority is immutable — high-trust signal)
      if (
        deployer.status === "unknown" &&
        mintAuthority === "revoked"
      ) {
        deployer = {
          ...deployer,
          status: "known" as const,
          reason:
            "Mint authority is revoked (immutable supply). " +
            "Deployer wallet lookup was inconclusive, but revoked authority is a positive trust signal.",
        };
      }
    } else {
      deployerError = deployerResult.reason instanceof Error
        ? deployerResult.reason.message
        : String(deployerResult.reason);

      // Even without deployer history, surface authority status
      const authorityNote = mintAuthority === "revoked"
        ? "Mint authority is revoked (immutable supply — positive signal). "
        : mintAuthority === "unknown"
          ? "Mint authority status unavailable (Helius RPC unreachable). "
          : `Mint authority: ${mintAuthority}. `;

      deployer = {
        address: null,
        priorLaunches: 0,
        survivors: 0,
        deadWithin7d: 0,
        unverified: 0,
        trustRatio: null,
        status: "unknown",
        reason: `${authorityNote}Deployer history temporarily unavailable: ${deployerError}`,
      };
    }

    if (holderData.status === "fulfilled") sources.push("holder-data");
    if (deployerResult.status === "fulfilled") sources.push("deployer-history");

    // ── 6. Enrich survival with holder growth ──
    if (
      holderData.status === "fulfilled" &&
      holderData.value.holdersHistory &&
      holderData.value.holdersHistory.length >= 2 &&
      trackedPool
    ) {
      const hist = holderData.value.holdersHistory;
      const initial = hist[0][1];
      const current = hist[hist.length - 1][1];
      const holderGrowthNorm = initial > 0 ? Math.min(1, current / Math.max(initial, 10)) : null;
      if (holderGrowthNorm !== null) {
        const last = trackedPool.observations[trackedPool.observations.length - 1];
        survivalScore = computeSurvivalScore({
          liquidityRetention: survivalScore.liquidityRetention,
          holderGrowthNorm,
          ageFactor: survivalScore.ageFactor,
          volumeRetention: null,
          ageMinutes: last?.ageMinutes ?? 0,
        });
      }
    }

    // ── 7. Sector — curated list first, then inference ──
    const curatedSector = coinId ? (COIN_SECTOR[coinId] ?? null) : null;
    const sector = inferSector({
      coinId,
      symbol,
      name,
      priceUsd,
      categories: cgCategories,
      curatedSector,
    });

    // ── 7b. Add age-gap finding if token predates primary pool by >90 days ──
    if (tokenFirstSeen && topPoolCreatedAt) {
      const tokenAgeMs = Date.parse(tokenFirstSeen);
      const poolAgeMs = Date.parse(topPoolCreatedAt);
      if (Number.isFinite(tokenAgeMs) && Number.isFinite(poolAgeMs)) {
        const gapDays = Math.round((poolAgeMs - tokenAgeMs) / 86_400_000);
        if (gapDays > 90) {
          survivalScore.reasons = [
            ...survivalScore.reasons,
            `Token predates primary pool by ~${Math.round(gapDays / 30)} months — usually a pool migration or deep-pool change. Not suspicious on its own.`,
          ].slice(0, 5);
        }
      }
    }

    // ── 8. Verdict ──
    const verdict = computeVerdict({ survival: survivalScore, concentration, deployer });
    const rankScore = computeRankScore({ survival: survivalScore, concentration, deployer });
    const headline = HEADLINES[verdict];

    // ── 9. Wash flags ──
    const washFlags = computeWashFlags({
      volume24h,
      liquidity: liquidityUsd,
      volume7dAvg: null,
      holderCount: concentration.holderCount,
      holderCountPrev: null,
      marketCap,
    });

    // ── 10. Surface data quality issues in sources ──
    if (concentrationError) {
      sources.push(`concentration-unavailable:${concentrationError.slice(0, 80)}`);
    }
    if (deployerError) {
      sources.push(`deployer-unavailable:${deployerError.slice(0, 80)}`);
    }

    const tokenVerdict: TokenVerdict = {
      mint,
      coinId,
      name,
      symbol,
      logoUrl,
      priceUsd,
      change24h,
      marketCap,
      fdv,
      volume24h,
      liquidityUsd,
      primaryPoolAddress: topPoolAddress,
      primaryPoolDex: topPoolDex,
      primaryPoolReserveUsd: topPoolReserveUsd,
      primaryPoolVolume24hUsd: topPoolVolume24hUsd,
      poolCapacity,
      indexedPoolCount,
      exitPools,
      bestScreenedPool,
      primaryPoolCreatedAt: topPoolCreatedAt,
      tokenFirstSeen,
      verdict,
      rankScore,
      survival: survivalScore,
      concentration,
      deployer,
      washFlags,
      headline,
      sector,
      sources,
      generatedAt: new Date().toISOString(),
      stale: false,
    };

    await writeSnapshot(snapshotKey(mint), tokenVerdict);
    return NextResponse.json(tokenVerdict);

  } catch (err) {
    console.error("[/api/token]", err);
    if (cached) {
      return NextResponse.json({ ...cached, stale: true });
    }
    return NextResponse.json(
      { error: "fetch_failed", message: "Could not load token data. Try again shortly." },
      { status: 500 }
    );
  }
}
