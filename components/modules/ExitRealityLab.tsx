"use client";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/primitives/accordion";

import { useState } from "react";
import { useSurvival } from "@/lib/api";
import {
  assessExitReality,
  type ExitCondition,
} from "@/lib/analytics/exit-reality";
import type { TokenVerdict } from "@/lib/types/terminal";
import { Card } from "@/components/ui/Card";
import { LiquidityStressLab } from "@/components/modules/LiquidityStressLab";
import { WatchTokenButton } from "@/components/modules/WatchTokenButton";

const COPY: Record<
  ExitCondition,
  { title: string; tone: string; detail: string }
> = {
  unavailable: {
    title: "Capacity unknown",
    tone: "text-fg-soft",
    detail:
      "The largest pool does not have both reserve and trading observations. Refresh the token data to run this screen.",
  },
  no_trading: {
    title: "No trading observed",
    tone: "text-negative",
    detail:
      "The largest pool recorded no 24-hour volume. There is no observed turnover to compare with your position.",
  },
  stressed: {
    title: "Exit pressure is high",
    tone: "text-negative",
    detail:
      "Your position exceeds 10% of this pool's reserves or one full day of its observed trading volume.",
  },
  thin: {
    title: "Exit capacity looks thin",
    tone: "text-gold",
    detail:
      "Your position exceeds 2% of this pool's reserves or 25% of one day of observed trading volume.",
  },
  within_observed_range: {
    title: "Within observed ranges",
    tone: "text-positive",
    detail:
      "Your position is below both screening thresholds. Execution still depends on current quotes, routing, and market conditions.",
  },
};

function money(value: number | null | undefined) {
  return value == null || !Number.isFinite(value)
    ? "Unavailable"
    : `$${Math.round(value).toLocaleString()}`;
}

function percent(value: number | null, amountUsd: number) {
  if (value === null) return "—";
  return value === 0 && amountUsd > 0 ? "<0.01%" : `${value}%`;
}

export function ExitRealityLab({ token }: { token: TokenVerdict }) {
  const [amount, setAmount] = useState("500");
  const [copied, setCopied] = useState(false);
  const { data: study } = useSurvival();
  const amountUsd = Number(amount);
  const screenedPool = token.bestScreenedPool;
  const screenedReserve =
    screenedPool?.reserveUsd ?? token.primaryPoolReserveUsd;
  const screenedVolume =
    screenedPool?.volume24hUsd ?? token.primaryPoolVolume24hUsd;
  const result = assessExitReality(amountUsd, screenedReserve, screenedVolume);
  const copy = COPY[result.condition];
  const cohortRate = study?.rows
    .find(
      (row) => row.launchpad === (screenedPool?.dex ?? token.primaryPoolDex),
    )
    ?.rates.find((rate) => rate.label === "7d");
  const overallRate = study?.overall.rates.find((rate) => rate.label === "7d");
  const topShare =
    token.primaryPoolReserveUsd != null &&
    token.liquidityUsd != null &&
    token.liquidityUsd > 0
      ? Math.round((token.primaryPoolReserveUsd / token.liquidityUsd) * 1000) /
        10
      : null;

  async function copyBrief() {
    const turnover =
      screenedVolume === 0
        ? "no observed trading"
        : percent(result.turnoverSharePct, amountUsd);
    const brief = `${token.symbol ?? token.mint} exit capacity screen: a ${money(amountUsd)} position is ${percent(result.reserveSharePct, amountUsd)} of the selected pool's reserves and ${turnover} of its trailing 24h volume. Condition: ${copy.title}. Pool snapshot: ${token.generatedAt}. Screening assumptions: 2% reserves, 25% volume. Data by CoinGecko. ${window.location.href}`;
    try {
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
          Exit Reality Lab · CoinGecko onchain data
        </p>
        <h2 className="mt-2 text-2xl font-bold">
          Could a position this size meet real market activity?
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-fg-soft">
          Enter a position size in USD. The lab scans up to 200
          CoinGecko-indexed Solana pools and selects the one with the highest
          capacity under its published reserve and turnover thresholds. This is
          a capacity screen, not a trade quote or a promise of an exit.
        </p>
        <label
          className="mt-5 block max-w-xs text-xs font-semibold uppercase tracking-widest text-fg-faint"
          htmlFor="exit-amount"
        >
          Position size (USD)
        </label>
        <div className="mt-2 flex max-w-xs items-center rounded-lg border border-line bg-raised px-3 focus-within:border-gold">
          <span className="text-fg-faint">$</span>
          <input
            id="exit-amount"
            type="number"
            min="1"
            step="any"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className="w-full bg-transparent px-2 py-3 font-mono text-lg text-fg outline-none"
          />
        </div>
        {(!Number.isFinite(amountUsd) || amountUsd <= 0) && (
          <p className="mt-2 text-xs text-negative">
            Enter an amount greater than zero.
          </p>
        )}
        <WatchTokenButton token={token} amountUsd={amountUsd} />
      </Card>

      <Card>
        <p className="text-xs uppercase tracking-widest text-fg-faint">
          Capacity screen
        </p>
        <h3 className={`mt-2 text-2xl font-bold ${copy.tone}`}>{copy.title}</h3>
        <p className="mt-2 text-sm leading-6 text-fg-soft">{copy.detail}</p>
        {screenedPool && (
          <p className="mt-3 text-xs text-fg-faint">
            Selected venue:{" "}
            <a
              href={`https://www.geckoterminal.com/solana/pools/${screenedPool.address}`}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-gold hover:underline"
            >
              {screenedPool.dex ?? "Unknown DEX"} ·{" "}
              {screenedPool.address.slice(0, 6)}…
              {screenedPool.address.slice(-4)} ↗
            </a>{" "}
            · screened capacity {money(screenedPool.screenedCapacityUsd)}
          </p>
        )}
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-raised p-4">
            <p className="text-xs text-fg-faint">
              Share of selected pool reserves
            </p>
            <p className="mt-1 font-mono text-xl font-semibold">
              {percent(result.reserveSharePct, amountUsd)}
            </p>
            <p className="mt-1 text-xs text-fg-faint">
              Position ÷ {money(screenedReserve)} reserve
            </p>
          </div>
          <div className="rounded-lg bg-raised p-4">
            <p className="text-xs text-fg-faint">
              Share of selected pool 24h turnover
            </p>
            <p className="mt-1 font-mono text-xl font-semibold">
              {result.turnoverSharePct == null && screenedVolume === 0
                ? "No trades"
                : percent(result.turnoverSharePct, amountUsd)}
            </p>
            <p className="mt-1 text-xs text-fg-faint">
              Position ÷ {money(screenedVolume)} traded
            </p>
          </div>
        </div>
        {result.reserveNeededForLowPressure !== null && (
          <p className="mt-4 text-sm leading-6 text-fg-soft">
            For this position to fall below both screening thresholds, this pool
            would need at least{" "}
            <strong className="text-fg">
              {money(result.reserveNeededForLowPressure)}
            </strong>{" "}
            in reserves and{" "}
            <strong className="text-fg">
              {money(result.volumeNeededForLowPressure)}
            </strong>{" "}
            of trailing 24-hour volume.
          </p>
        )}
        <button
          type="button"
          onClick={copyBrief}
          disabled={!Number.isFinite(amountUsd) || amountUsd <= 0}
          className="mt-5 rounded-lg border border-gold/50 bg-gold-muted px-4 py-2 text-sm font-semibold text-gold hover:border-gold disabled:cursor-not-allowed disabled:opacity-40"
        >
          {copied ? "Copied evidence brief" : "Copy evidence brief"}
        </button>
      </Card>

      <LiquidityStressLab
        key={token.mint}
        token={token}
        amountUsd={amountUsd}
      />

      <Card>
        <h3 className="text-lg font-semibold">
          Where the liquidity actually sits
        </h3>
        {token.poolCoverage?.complete !== true && (
          <p role="status" className="mt-2 text-sm text-gold">
            Partial pool coverage:{" "}
            {token.poolCoverage?.reason ??
              "legacy snapshot; completeness unknown"}
            . Liquidity and capacity describe only the pools returned, not the
            entire token market.
          </p>
        )}
        <p className="mt-2 text-sm leading-6 text-fg-soft">
          The deepest observed pool holds{" "}
          {topShare === null ? "an unknown share" : `${topShare}%`} of the{" "}
          {money(token.liquidityUsd)} observed reserves across{" "}
          {token.indexedPoolCount ?? "the indexed"} pools. Reserves in separate
          pools cannot be treated as one executable quote.
        </p>
        {token.poolCapacity?.length ? (
          <div className="mt-4 divide-y divide-line rounded-lg border border-line">
            {token.poolCapacity.map((pool, index) => (
              <div
                key={pool.address}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <span className="mr-2 font-mono text-xs text-fg-faint">
                    {index + 1}.
                  </span>
                  <span className="font-medium text-fg">
                    {pool.dex ?? "Unknown DEX"}
                  </span>
                  <a
                    href={`https://www.geckoterminal.com/solana/pools/${pool.address}`}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-2 font-mono text-xs text-gold hover:underline"
                  >
                    {pool.address.slice(0, 6)}…{pool.address.slice(-4)} ↗
                  </a>
                </div>
                <div className="flex gap-5 font-mono text-xs">
                  <span>
                    <span className="mr-1 text-fg-faint">Reserves</span>
                    {money(pool.reserveUsd)}
                  </span>
                  <span>
                    <span className="mr-1 text-fg-faint">24h traded</span>
                    {money(pool.volume24hUsd)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-fg-soft">
            No indexed pool breakdown is available.
          </p>
        )}
        <p className="mt-3 text-xs text-fg-faint">
          Top five by reserves, from up to 200 CoinGecko indexed pools. Other
          pools may exist and current routing may differ.
        </p>
      </Card>

      <Card>
        <h3 className="text-lg font-semibold">The cohort context</h3>
        {cohortRate && cohortRate.sampleSize >= 5 ? (
          <p className="mt-2 text-sm leading-6 text-fg-soft">
            At seven days, {cohortRate.pct}% of{" "}
            <strong className="text-fg">{cohortRate.sampleSize}</strong> sampled
            pools from this launchpad retained at least $1,000 in reserves,
            while {cohortRate.activePct}% traded at least $100 in 24 hours.
          </p>
        ) : overallRate && overallRate.sampleSize > 0 ? (
          <p className="mt-2 text-sm leading-6 text-fg-soft">
            Across all sampled launchpads at seven days, {overallRate.pct}% of{" "}
            <strong className="text-fg">{overallRate.sampleSize}</strong>{" "}
            observed pools retained at least $1,000 in reserves, while{" "}
            {overallRate.activePct}% traded at least $100 in 24 hours.
          </p>
        ) : (
          <p className="mt-2 text-sm text-fg-soft">
            No mature seven-day cohort is available yet.
          </p>
        )}
        <p className="mt-3 text-xs leading-5 text-fg-faint">
          This is historical context from a sampled cohort, not a probability
          for this token. Cohort captured{" "}
          {study?.meta.capturedAt
            ? new Date(study.meta.capturedAt).toLocaleString("en-US", {
                timeZone: "UTC",
                timeZoneName: "short",
              })
            : "at an unknown time"}
          .
        </p>
      </Card>

      <Accordion
        type="single"
        collapsible
        className="rounded-lg border border-line px-4"
      >
        <AccordionItem value="method" className="border-0">
          <AccordionTrigger>How this capacity screen works</AccordionTrigger>
          <p className="pb-4 text-xs text-fg-soft">
            Research estimate, not a trade quote.
          </p>
          <AccordionContent>
            <p className="text-xs leading-6 text-fg-faint">
              Method: per-pool screened capacity is the smaller of 2% of
              reserves and 25% of trailing 24-hour volume. The highest-capacity
              indexed pool is selected; if none traded, the deepest pool is
              shown. These are screening assumptions, not measured slippage.
              Concentrated liquidity, routing, fees, and changing order flow are
              not modeled. Pool reading captured{" "}
              {new Date(token.generatedAt).toLocaleString("en-US", {
                timeZone: "UTC",
                timeZoneName: "short",
              })}
              {token.stale ? " (stale snapshot)" : ""}. Data by CoinGecko.
            </p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
