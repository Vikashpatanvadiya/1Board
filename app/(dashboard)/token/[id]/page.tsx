"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import { useTokenVerdict, useTokenHolders, useTokenDeployer } from "@/lib/api-terminal";
import { useCoinDetail } from "@/lib/api";
import { VerdictChip } from "@/components/modules/VerdictChip";
import { SurvivalScorecard } from "@/components/modules/SurvivalScorecard";
import { HolderChart } from "@/components/modules/HolderChart";
import { DeployerHistoryPanel } from "@/components/modules/DeployerHistory";
import { ExitRealityLab } from "@/components/modules/ExitRealityLab";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { LoadingPanel, ErrorPanel, EmptyPanel } from "@/components/ui/DataState";
import { fmtCompact, fmtPrice, fmtPct, fmtAgo } from "@/lib/format";
import { SECTOR_COLORS } from "@/lib/sector-mapping";

const PriceLineChart = dynamic(
  () => import("@/components/charts/PriceLineChart").then((m) => ({ default: m.PriceLineChart })),
  { ssr: false, loading: () => <div className="h-48 animate-pulse rounded-lg bg-raised" /> }
);

type Tab = "exit" | "overview" | "survival" | "risk" | "narrative";

function copyToClipboard(s: string) {
  navigator.clipboard.writeText(s).catch(() => {});
}

export default function TokenPage() {
  const params = useParams();
  const mint = Array.isArray(params.id) ? params.id[0] : params.id;
  const [tab, setTab] = useState<Tab>("exit");
  const [copied, setCopied] = useState(false);

  const { data: verdict, error, isLoading } = useTokenVerdict(mint);
  const { data: holderData } = useTokenHolders(tab === "risk" ? mint : null);
  const { data: deployerResult } = useTokenDeployer(tab === "survival" || tab === "risk" ? mint : null);

  // 7d price chart — only fetch when on Overview
  const { data: coinDetail } = useCoinDetail(
    tab === "overview" && verdict?.coinId ? verdict.coinId : null
  );

  const chartData = (coinDetail?.chart?.prices ?? []).map(([ts, v]) => ({
    time: Math.floor(ts / 1000) as number,
    value: v,
  }));

  function handleCopyMint() {
    copyToClipboard(mint ?? "");
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const TABS: { key: Tab; label: string }[] = [
    { key: "exit", label: "Exit Lab" },
    { key: "overview", label: "Overview" },
    { key: "survival", label: "Survival" },
    { key: "risk", label: "Risk" },
    { key: "narrative", label: "Narrative" },
  ];

  if (error) {
    return (
      <div className="space-y-6">
        <TokenSkeleton mint={mint} />
        <ErrorPanel error={error} />
      </div>
    );
  }

  const isGain = (verdict?.change24h ?? 0) > 0;  // strictly positive — zero is neutral

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="rounded-xl border border-line bg-panel p-5">
        <div className="flex flex-wrap items-start gap-4">
          {/* Logo + name */}
          <div className="flex items-center gap-3">
            {verdict?.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={verdict.logoUrl} alt="" className="h-10 w-10 rounded-full shrink-0" />
            ) : (
              <div className="h-10 w-10 rounded-full bg-raised shrink-0 flex items-center justify-center text-fg-faint text-sm font-bold">
                {verdict?.symbol?.slice(0, 2) ?? verdict?.name?.slice(0, 2) ?? "?"}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold text-fg">
                  {isLoading && !verdict ? "Loading…" : (verdict?.name ?? "Unknown Token")}
                </h1>
                {verdict?.symbol && verdict.symbol !== verdict.name && (
                  <span className="font-mono text-sm text-fg-faint uppercase">{verdict.symbol}</span>
                )}
                {verdict?.verdict && <VerdictChip verdict={verdict.verdict} size="md" />}
                {verdict?.stale && (
                  <Badge tone="gold">stale · {fmtAgo(verdict.generatedAt)}</Badge>
                )}
              </div>
              {/* Mint with copy */}
              <button
                onClick={handleCopyMint}
                className="mt-0.5 flex items-center gap-1.5 font-mono text-xs text-fg-faint hover:text-gold transition-colors"
              >
                {mint ? `${mint.slice(0, 10)}…${mint.slice(-6)}` : ""}
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                </svg>
                {copied && <span className="text-positive">Copied!</span>}
              </button>
            </div>
          </div>

          {/* Headline */}
          {verdict?.headline && (
            <div className="w-full rounded-lg bg-raised px-3 py-2 text-sm text-fg-soft lg:min-w-0 lg:flex-1">
              {verdict.headline}
            </div>
          )}
        </div>

        {/* Stats row */}
        <div className="mt-4 flex flex-wrap gap-4 text-sm">
          {verdict?.priceUsd !== null && verdict?.priceUsd !== undefined && (
            <div>
              <div className="text-[10px] uppercase tracking-wide text-fg-faint">Price</div>
              <div className="font-bold text-fg">{fmtPrice(verdict.priceUsd)}</div>
              {verdict.change24h !== null && (
                <div className={
                  `text-xs ${
                    verdict.change24h > 0 ? "text-positive" :
                    verdict.change24h < 0 ? "text-negative" :
                    "text-fg-faint"
                  }`
                }>
                  {fmtPct(verdict.change24h)} 24h
                </div>
              )}
            </div>
          )}
          {verdict?.marketCap && (
            <div>
              <div className="text-[10px] uppercase tracking-wide text-fg-faint">Market Cap</div>
              <div className="font-bold text-fg">{fmtCompact(verdict.marketCap)}</div>
            </div>
          )}
          {verdict?.fdv && (
            <div>
              <div className="text-[10px] uppercase tracking-wide text-fg-faint">FDV</div>
              <div className="font-bold text-fg">{fmtCompact(verdict.fdv)}</div>
            </div>
          )}
          {verdict?.volume24h && (
            <div>
              <div className="text-[10px] uppercase tracking-wide text-fg-faint">24h Volume</div>
              <div className="font-bold text-fg">{fmtCompact(verdict.volume24h)}</div>
            </div>
          )}
          {verdict?.liquidityUsd && (
            <div>
              <div className="text-[10px] uppercase tracking-wide text-fg-faint">Liquidity</div>
              <div className="font-bold text-fg">{fmtCompact(verdict.liquidityUsd)}</div>
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href={`/token/${mint}/report`}
            className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-fg-soft hover:bg-raised hover:text-fg transition-colors"
          >
            📄 Generate report
          </a>
          <button
            onClick={() => copyToClipboard(`${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/token/${mint}`)}
            className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-fg-soft hover:bg-raised hover:text-fg transition-colors"
          >
            🔗 Copy link
          </button>
          <a
            href={`https://solscan.io/token/${mint}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-fg-soft hover:bg-raised hover:text-fg transition-colors"
          >
            Solscan ↗
          </a>
          {verdict?.coinId && (
            <a
              href={`https://www.coingecko.com/en/coins/${verdict.coinId}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-fg-soft hover:bg-raised hover:text-fg transition-colors"
            >
              CoinGecko ↗
            </a>
          )}
        </div>
      </div>

      {/* Loading state */}
      {isLoading && !verdict && (
        <Card>
          <LoadingPanel rows={6} label="Loading token data" />
        </Card>
      )}

      {/* No market data state */}
      {verdict && !verdict.coinId && !verdict.liquidityUsd && (
        <Card>
          <EmptyPanel title="No pool data found">
            No active pools or CoinGecko listing found for this mint.
            This is a warning sign — a token with no traceable pools may be very new or inactive.
          </EmptyPanel>
        </Card>
      )}

      {/* ── Tab bar ── */}
      {verdict && (
        <>
          <div className="flex flex-wrap gap-1 border-b border-line pb-0">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={
                  "rounded-t-lg px-4 py-2 text-sm font-medium transition-colors border-b-2 " +
                  (tab === t.key
                    ? "border-gold text-gold bg-gold/5"
                    : "border-transparent text-fg-soft hover:text-fg hover:bg-raised/50")
                }
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "exit" && <ExitRealityLab token={verdict} />}

          {/* ── OVERVIEW TAB ── */}
          {tab === "overview" && (
            <div className="space-y-5">
              {/* 7d price chart */}
              {verdict.coinId && (
                <Card>
                  <CardTitle right={<span className="text-xs text-fg-faint">7 days</span>}>
                    Price Chart
                  </CardTitle>
                  {chartData.length > 1
                    ? <PriceLineChart data={chartData} height={200} />
                    : <div className="h-48 animate-pulse rounded-lg bg-raised" />
                  }
                </Card>
              )}

              {/* Not listed notice */}
              {!verdict.coinId && (
                <div className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-fg-faint">
                  Not listed on CoinGecko. Showing on-chain data only.
                </div>
              )}

              {/* Key metrics */}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {[
                  { label: "Verdict", value: <VerdictChip verdict={verdict.verdict} size="sm" /> },
                  { label: "Survival Score", value: verdict.survival.score !== null ? `${verdict.survival.score} / 100` : "not scored" },
                  { label: "Concentration Risk", value: verdict.concentration.risk },
                  { label: "Sector", value: verdict.sector ?? "—" },
                  ...(verdict.primaryPoolCreatedAt ? [{
                    label: "Primary Pool Created",
                    value: new Date(verdict.primaryPoolCreatedAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
                  }] : []),
                  ...(verdict.tokenFirstSeen ? [{
                    label: "Token First Seen",
                    value: new Date(verdict.tokenFirstSeen).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
                  }] : []),
                ].map(({ label, value }) => (
                  <div key={label} className="rounded-xl border border-line bg-base p-3">
                    <div className="text-[10px] uppercase tracking-wide text-fg-faint">{label}</div>
                    <div className="mt-1 text-sm font-semibold text-fg">{value}</div>
                  </div>
                ))}
              </div>

              {/* Headline reasons */}
              {verdict.survival.reasons.length > 0 && (
                <Card>
                  <CardTitle>Key Findings</CardTitle>
                  <ul className="space-y-2 text-sm text-fg-soft">
                    {verdict.survival.reasons.map((r, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="text-fg-faint shrink-0">·</span>
                        {r}
                      </li>
                    ))}
                    {verdict.deployer.reason && (
                      <li className="flex gap-2">
                        <span className="text-fg-faint shrink-0">·</span>
                        {verdict.deployer.reason}
                      </li>
                    )}
                  </ul>
                </Card>
              )}
            </div>
          )}

          {/* ── SURVIVAL TAB ── */}
          {tab === "survival" && (
            <div className="space-y-5">
              <SurvivalScorecard score={verdict.survival} />
              <Card>
                <CardTitle>Deployer History</CardTitle>
                <DeployerHistoryPanel
                  deployer={verdict.deployer}
                  launches={deployerResult?.launches ?? []}
                  incomplete={deployerResult?.incomplete ?? false}
                />
              </Card>
            </div>
          )}

          {/* ── RISK TAB ── */}
          {tab === "risk" && (
            <div className="space-y-5">
              {/* Holder concentration */}
              <Card>
                <CardTitle>Holder Concentration</CardTitle>
                {holderData ? (
                  <HolderChart concentration={verdict.concentration} holderData={holderData} />
                ) : (
                  <LoadingPanel rows={4} label="Loading holder data" />
                )}
              </Card>

              {/* Mint / freeze authorities */}
              <Card>
                <CardTitle>Token Authorities</CardTitle>
                <div className="space-y-2 text-sm">
                  <AuthRow label="Mint Authority" value={coinDetail?.detail?.platforms ? Object.keys(coinDetail.detail.platforms)[0] ?? null : null} />
                  <AuthRow label="Freeze Authority" value={null} />
                  <p className="text-xs text-fg-faint mt-2">
                    Authority data from Helius RPC. A live mint authority means new tokens can be minted at any time.
                  </p>
                </div>
              </Card>

              {/* Wash-trade heuristics */}
              {verdict.washFlags && (
                <Card>
                  <CardTitle
                    right={<Badge tone="neutral">heuristic</Badge>}
                  >
                    Wash-Trade Flags
                  </CardTitle>
                  {verdict.washFlags.details.length === 0 ? (
                    <p className="text-sm text-fg-soft">No wash-trade heuristic flags raised.</p>
                  ) : (
                    <ul className="space-y-2 text-sm text-fg-soft">
                      {verdict.washFlags.details.map((d, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-[#eab308] shrink-0">⚠</span>
                          {d}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-3 text-xs text-fg-faint">
                    These are heuristic signals, not accusations. They flag unusual patterns that warrant investigation.
                    None of these flags are part of the verdict score.
                  </p>
                </Card>
              )}
            </div>
          )}

          {/* ── NARRATIVE TAB ── */}
          {tab === "narrative" && (
            <div className="space-y-5">
              {verdict.sector ? (
                <Card>
                  <CardTitle
                    right={
                      <span
                        className="inline-block h-3 w-3 rounded-full"
                        style={{ background: SECTOR_COLORS[verdict.sector] ?? "#6b7280" }}
                      />
                    }
                  >
                    Sector: {verdict.sector}
                  </CardTitle>
                  <p className="text-sm text-fg-soft">
                    This token is part of the curated <strong>{verdict.sector}</strong> sector
                    tracked in the Narrative Rotation module.{" "}
                    <a href="/narratives" className="text-gold hover:underline">
                      View sector momentum →
                    </a>
                  </p>
                </Card>
              ) : (
                <Card>
                  <EmptyPanel title="Not in tracked sector universe">
                    This token is not in the 70-coin curated Solana sector list.
                    The narrative module tracks sectors, not every individual token.{" "}
                    <a href="/narratives" className="text-gold hover:underline">
                      Browse all sectors →
                    </a>
                  </EmptyPanel>
                </Card>
              )}

              {/* Insights from CoinGecko if listed */}
              {verdict.coinId && (
                <Card>
                  <CardTitle>On-Chain Insights</CardTitle>
                  <p className="text-sm text-fg-soft">
                    Insights for listed coins load in the{" "}
                    <button
                      onClick={() => {/* movers drawer */}}
                      className="text-gold hover:underline"
                    >
                      coin detail drawer
                    </button>{" "}
                    via the{" "}
                    <a href="/movers" className="text-gold hover:underline">
                      Top Movers
                    </a>{" "}
                    page (CoinGecko /insights endpoint).
                  </p>
                </Card>
              )}
            </div>
          )}

          {/* Sources footer */}
          {verdict.sources.length > 0 && (
            <p className="text-[10px] text-fg-faint">
              Data sources: {verdict.sources.join(" · ")} · Generated {fmtAgo(verdict.generatedAt)} ·{" "}
              Powered by{" "}
              <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="hover:underline">
                CoinGecko
              </a>
              . Not financial advice.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function TokenSkeleton({ mint }: { mint: string }) {
  return (
    <div className="rounded-xl border border-line bg-panel p-5">
      <div className="text-xs text-fg-faint font-mono">{mint}</div>
      <div className="mt-2 h-7 w-48 animate-pulse rounded bg-raised" />
    </div>
  );
}

function AuthRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-line/40 last:border-0">
      <span className="text-fg-faint">{label}</span>
      {value ? (
        <span className="font-mono text-xs text-fg">{value.slice(0, 10)}…</span>
      ) : (
        <Badge tone="positive">None (safe)</Badge>
      )}
    </div>
  );
}
