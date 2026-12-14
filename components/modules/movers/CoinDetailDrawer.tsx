"use client";

import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/primitives/dialog";
import { useState } from "react";
import dynamic from "next/dynamic";
import { useCoinDetail } from "@/lib/api";
import { Badge } from "@/components/ui/Badge";
import {
  LoadingPanel,
  ErrorPanel,
  EmptyPanel,
} from "@/components/ui/DataState";
import {
  fmtCompact,
  fmtPrice,
  fmtPct,
  fmtPctOrDash,
  fmtNum,
  fmtAgo,
} from "@/lib/format";
import type { MoverToken } from "@/lib/types";

const PriceLineChart = dynamic(
  () =>
    import("@/components/charts/PriceLineChart").then((m) => ({
      default: m.PriceLineChart,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="h-[200px] animate-pulse rounded-lg bg-raised" />
    ),
  },
);

type Tab = "overview" | "markets" | "news";

interface Props {
  token: MoverToken;
  onClose: () => void;
}

function fmtSupply(n: number | null): string {
  if (!n) return "—";
  if (n >= 1e9) return (n / 1e9).toFixed(3) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(3) + "M";
  return fmtNum(Math.round(n));
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function truncateAddress(addr: string): string {
  return addr.slice(0, 6) + "…" + addr.slice(-6);
}

function RangBar({
  low,
  high,
  current,
}: {
  low: number;
  high: number;
  current: number;
}) {
  const range = high - low;
  const pct =
    range > 0
      ? Math.min(100, Math.max(0, ((current - low) / range) * 100))
      : 50;
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="tabular-nums text-fg-faint w-20 text-right">
        {fmtPrice(low)}
      </span>
      <div className="relative flex-1 h-1.5 rounded-full bg-raised overflow-hidden">
        <div
          className="absolute inset-y-0 left-0 rounded-full"
          style={{
            width: `${pct}%`,
            background: "linear-gradient(to right, #ef4444, #eab308, #22c55e)",
          }}
        />
      </div>
      <span className="tabular-nums text-fg-faint w-20">{fmtPrice(high)}</span>
    </div>
  );
}

export function CoinDetailDrawer({ token, onClose }: Props) {
  const [tab, setTab] = useState<Tab>("overview");
  const { data, error, isLoading } = useCoinDetail(token.id);

  const md = data?.detail?.market_data;
  const tickers = (data?.detail?.tickers ?? [])
    .filter((t) => !t.is_anomaly && !t.is_stale)
    .slice(0, 15);
  const insights = data?.insights ?? [];

  const chartData = (data?.chart?.prices ?? []).map(([ts, v]) => ({
    time: Math.floor(ts / 1000) as number,
    value: v,
  }));
  const firstPrice = chartData[0]?.value ?? 0;
  const lastPrice = chartData[chartData.length - 1]?.value ?? 0;
  const chart7dPct =
    firstPrice > 0 ? ((lastPrice - firstPrice) / firstPrice) * 100 : null;

  const isGain = (token.changePct ?? 0) >= 0;
  const price = md?.current_price?.usd ?? token.priceUsd ?? 0;
  const high24 = md?.high_24h?.usd ?? 0;
  const low24 = md?.low_24h?.usd ?? 0;

  const homepage = data?.detail?.links?.homepage?.find(Boolean) ?? null;
  const whitepaper = data?.detail?.links?.whitepaper ?? null;
  const twitter = data?.detail?.links?.twitter_screen_name ?? null;
  const telegram = data?.detail?.links?.telegram_channel_identifier ?? null;
  const explorers = (data?.detail?.links?.blockchain_site ?? [])
    .filter(Boolean)
    .slice(0, 3);
  const platforms = Object.entries(data?.detail?.platforms ?? {}).filter(
    ([, addr]) => addr,
  );
  const categories = (data?.detail?.categories ?? []).slice(0, 5);
  const description = stripHtml(data?.detail?.description?.en ?? "").slice(
    0,
    500,
  );

  const TABS: { key: Tab; label: string }[] = [
    { key: "overview", label: "Overview" },
    {
      key: "markets",
      label: `Markets${tickers.length ? ` (${tickers.length})` : ""}`,
    },
    {
      key: "news",
      label: `Insights${insights.length ? ` (${insights.length})` : ""}`,
    },
  ];

  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent className="flex max-h-[90dvh] w-[calc(100vw_-_32px)] max-w-5xl flex-col gap-0 overflow-hidden rounded-xl p-0">
        <DialogTitle className="sr-only">
          {token.name} market details
        </DialogTitle>
        <DialogDescription className="sr-only">
          Price history, market statistics, exchange markets, and insights from
          CoinGecko.
        </DialogDescription>
        {/* ── Header ── */}
        <div className="shrink-0 border-b border-line">
          <div className="mx-auto max-w-5xl px-5 py-5 pr-16">
            <div className="flex items-start gap-3">
              {token.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={token.image}
                  alt={token.symbol}
                  className="h-10 w-10 rounded-full shrink-0 mt-0.5"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />
              ) : (
                <div className="h-10 w-10 rounded-full bg-raised shrink-0 mt-0.5" />
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-fg">{token.name}</h2>
                  <span className="font-mono text-sm text-fg-faint uppercase">
                    {token.symbol}
                  </span>
                  {token.marketCapRank && (
                    <Badge tone="neutral">#{token.marketCapRank}</Badge>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-baseline gap-2">
                  <span className="text-2xl font-bold text-fg tabular-nums">
                    {fmtPrice(price)}
                  </span>
                  {token.changePct !== null && (
                    <Badge tone={isGain ? "positive" : "negative"}>
                      {isGain ? "▲" : "▼"} {fmtPct(Math.abs(token.changePct))}{" "}
                      (24h)
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {/* 24h range bar */}
            {high24 > 0 && low24 > 0 && (
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-[10px] text-fg-faint">
                  <span>24h Range</span>
                </div>
                <RangBar low={low24} high={high24} current={price} />
              </div>
            )}

            {/* Tab bar */}
            <div className="mt-4 flex gap-1">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={
                    "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors " +
                    (tab === t.key
                      ? "bg-raised text-fg border border-line-strong"
                      : "text-fg-soft hover:text-fg hover:bg-raised/50")
                  }
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          {/* end max-w container */}
        </div>
        {/* end header */}

        {/* ── Scrollable body ── */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-4xl">
            {error && (
              <div className="px-6 py-5">
                <ErrorPanel error={error} />
              </div>
            )}
            {isLoading && !data && (
              <div className="px-6 py-5">
                <LoadingPanel rows={6} />
              </div>
            )}

            {/* ── OVERVIEW TAB ── */}
            {tab === "overview" && data && (
              <div className="space-y-5 px-6 py-5">
                {/* Price chart */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-fg-faint">
                      Price — 7 days
                    </span>
                    {chart7dPct !== null && (
                      <span
                        className={
                          chart7dPct >= 0
                            ? "text-xs text-positive"
                            : "text-xs text-negative"
                        }
                      >
                        {fmtPct(chart7dPct)} 7d
                      </span>
                    )}
                  </div>
                  {chartData.length > 1 ? (
                    <PriceLineChart data={chartData} height={300} />
                  ) : (
                    <EmptyPanel title="No chart data" />
                  )}
                </div>

                {/* Key metrics */}
                {md && (
                  <div className="space-y-0 rounded-xl border border-line overflow-hidden">
                    <MetricRow
                      label="Market Cap"
                      value={fmtCompact(md.market_cap?.usd ?? 0)}
                    />
                    {md.outstanding_token_value_usd != null &&
                      md.outstanding_token_value_usd > 0 && (
                        <MetricRow
                          label="Outstanding Token Value"
                          value={fmtCompact(md.outstanding_token_value_usd)}
                        />
                      )}
                    <MetricRow
                      label="Fully Diluted Valuation"
                      value={fmtCompact(md.fully_diluted_valuation?.usd ?? 0)}
                    />
                    <MetricRow
                      label="24h Trading Volume"
                      value={fmtCompact(md.total_volume?.usd ?? 0)}
                    />
                    <MetricRow
                      label="24h Change"
                      value={fmtPctOrDash(md.price_change_percentage_24h)}
                      tone={
                        md.price_change_percentage_24h == null
                          ? undefined
                          : md.price_change_percentage_24h >= 0
                            ? "positive"
                            : "negative"
                      }
                    />
                    <MetricRow
                      label="7d Change"
                      value={fmtPctOrDash(md.price_change_percentage_7d)}
                      tone={
                        md.price_change_percentage_7d == null
                          ? undefined
                          : md.price_change_percentage_7d >= 0
                            ? "positive"
                            : "negative"
                      }
                    />
                    <MetricRow
                      label="30d Change"
                      value={fmtPctOrDash(md.price_change_percentage_30d)}
                      tone={
                        md.price_change_percentage_30d == null
                          ? undefined
                          : md.price_change_percentage_30d >= 0
                            ? "positive"
                            : "negative"
                      }
                    />
                    <MetricRow
                      label="Circulating Supply"
                      value={`${fmtSupply(md.circulating_supply)} ${token.symbol}`}
                    />
                    {md.total_supply != null && (
                      <MetricRow
                        label="Total Supply"
                        value={`${fmtSupply(md.total_supply)} ${token.symbol}`}
                      />
                    )}
                    {md.max_supply != null && (
                      <MetricRow
                        label="Max Supply"
                        value={`${fmtSupply(md.max_supply)} ${token.symbol}`}
                      />
                    )}
                  </div>
                )}

                {/* Historical price */}
                {md && (
                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-faint">
                      {token.symbol} Historical Price
                    </h3>
                    <div className="rounded-xl border border-line overflow-hidden">
                      <MetricRow
                        label="24h Range"
                        value={`${fmtPrice(md.low_24h?.usd ?? 0)} – ${fmtPrice(md.high_24h?.usd ?? 0)}`}
                      />
                      <MetricRow
                        label="All-Time High"
                        value={fmtPrice(md.ath?.usd ?? 0)}
                        sub={
                          md.ath_change_percentage?.usd != null
                            ? `${fmtPct(md.ath_change_percentage.usd)} from ATH`
                            : undefined
                        }
                        tone={
                          md.ath_change_percentage?.usd != null
                            ? md.ath_change_percentage.usd >= 0
                              ? "positive"
                              : "negative"
                            : undefined
                        }
                      />
                      <MetricRow
                        label="All-Time Low"
                        value={fmtPrice(md.atl?.usd ?? 0)}
                        sub={
                          md.atl_change_percentage?.usd != null
                            ? `${fmtPct(md.atl_change_percentage.usd)} from ATL`
                            : undefined
                        }
                        tone={
                          md.atl_change_percentage?.usd != null
                            ? md.atl_change_percentage.usd >= 0
                              ? "positive"
                              : "negative"
                            : undefined
                        }
                      />
                    </div>
                  </div>
                )}

                {/* Unit converter */}
                {price > 0 && (
                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-faint">
                      {token.symbol} Converter
                    </h3>
                    <div className="rounded-xl border border-line overflow-hidden">
                      <div className="flex items-center justify-between px-4 py-3 border-b border-line">
                        <span className="text-sm font-mono text-fg">1</span>
                        <span className="text-sm font-medium text-fg-faint uppercase">
                          {token.symbol}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-3">
                        <span className="text-sm font-mono text-fg tabular-nums">
                          {price >= 1 ? price.toFixed(2) : price.toFixed(6)}
                        </span>
                        <span className="text-sm font-medium text-fg-faint">
                          USD
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Info section */}
                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-faint">
                    Info
                  </h3>
                  <div className="rounded-xl border border-line overflow-hidden">
                    {/* Contract addresses */}
                    {platforms.map(([chain, addr]) => (
                      <InfoRow key={chain} label="Contract">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-fg">
                            {truncateAddress(addr)}
                          </span>
                          <button
                            onClick={() => navigator.clipboard.writeText(addr)}
                            className="text-fg-faint hover:text-fg transition-colors"
                            title="Copy address"
                          >
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <rect x="9" y="9" width="13" height="13" rx="2" />
                              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                            </svg>
                          </button>
                          <span className="text-[10px] text-fg-faint capitalize">
                            {chain.replace(/-/g, " ")}
                          </span>
                        </div>
                      </InfoRow>
                    ))}

                    {/* Website + Whitepaper */}
                    {(homepage || whitepaper) && (
                      <InfoRow label="Website">
                        <div className="flex flex-wrap gap-1.5">
                          {homepage && (
                            <LinkPill href={homepage}>
                              {homepage
                                .replace(/^https?:\/\//, "")
                                .replace(/\/$/, "")}
                            </LinkPill>
                          )}
                          {whitepaper && (
                            <LinkPill href={whitepaper}>Whitepaper</LinkPill>
                          )}
                        </div>
                      </InfoRow>
                    )}

                    {/* Explorers */}
                    {explorers.length > 0 && (
                      <InfoRow label="Explorers">
                        <div className="flex flex-wrap gap-1.5">
                          {explorers.map((url) => {
                            const name = new URL(url).hostname
                              .replace("www.", "")
                              .replace(".com", "")
                              .replace(".io", "");
                            return (
                              <LinkPill key={url} href={url}>
                                {name}
                              </LinkPill>
                            );
                          })}
                        </div>
                      </InfoRow>
                    )}

                    {/* Community */}
                    {(twitter || telegram) && (
                      <InfoRow label="Community">
                        <div className="flex flex-wrap gap-1.5">
                          {twitter && (
                            <LinkPill href={`https://x.com/${twitter}`}>
                              𝕏 Twitter
                            </LinkPill>
                          )}
                          {telegram && (
                            <LinkPill href={`https://t.me/${telegram}`}>
                              Telegram
                            </LinkPill>
                          )}
                        </div>
                      </InfoRow>
                    )}

                    {/* API ID */}
                    <InfoRow label="API ID">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-fg">
                          {token.id}
                        </span>
                        <button
                          onClick={() =>
                            navigator.clipboard.writeText(token.id)
                          }
                          className="text-fg-faint hover:text-fg transition-colors"
                          title="Copy ID"
                        >
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <rect x="9" y="9" width="13" height="13" rx="2" />
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                          </svg>
                        </button>
                      </div>
                    </InfoRow>

                    {/* Categories */}
                    {categories.length > 0 && (
                      <InfoRow label="Categories">
                        <div className="flex flex-wrap gap-1.5">
                          {categories.map((c) => (
                            <span
                              key={c}
                              className="rounded-md bg-raised px-2 py-0.5 text-xs text-fg-soft"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      </InfoRow>
                    )}

                    {/* Watchlists */}
                    {data?.detail?.watchlist_portfolio_users != null && (
                      <InfoRow label="Watchlists">
                        <span className="text-sm text-fg">
                          {fmtNum(data.detail.watchlist_portfolio_users)}
                        </span>
                      </InfoRow>
                    )}
                  </div>
                </div>

                {/* About */}
                {description && (
                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-faint">
                      About
                    </h3>
                    <p className="text-xs leading-5 text-fg-soft">
                      {description}
                      {(data?.detail?.description?.en?.length ?? 0) > 500 &&
                        "…"}
                    </p>
                  </div>
                )}

                <p className="text-[10px] text-fg-faint">
                  Source: CoinGecko /coins/{"{id}"} · refreshes every 5 min ·{" "}
                  <a
                    href={`https://www.coingecko.com/en/coins/${token.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline"
                  >
                    View on CoinGecko ↗
                  </a>
                </p>
              </div>
            )}

            {/* ── MARKETS TAB ── */}
            {tab === "markets" && (
              <div className="px-6 py-5">
                {!data && isLoading && <LoadingPanel rows={5} />}
                {tickers.length === 0 && !isLoading && (
                  <EmptyPanel title="No market data available" />
                )}
                {tickers.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-line">
                          {[
                            "#",
                            "Exchange",
                            "Pair",
                            "Price",
                            "Spread",
                            "+2% Depth",
                            "-2% Depth",
                            "24h Volume",
                          ].map((h) => (
                            <th
                              key={h}
                              className="pb-2 pr-3 text-left text-[10px] uppercase tracking-wide text-fg-faint font-medium whitespace-nowrap"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {tickers.map((t, i) => (
                          <tr
                            key={i}
                            className="border-b border-line/40 hover:bg-raised/50 transition-colors"
                          >
                            <td className="py-2.5 pr-3 text-fg-faint">
                              {i + 1}
                            </td>
                            <td className="py-2.5 pr-3">
                              {t.trade_url ? (
                                <a
                                  href={t.trade_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="font-medium text-fg hover:text-gold transition-colors"
                                >
                                  {t.market.name} ↗
                                </a>
                              ) : (
                                <span className="font-medium text-fg">
                                  {t.market.name}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 pr-3 font-mono text-fg-soft">
                              {t.base}/{t.target}
                            </td>
                            <td className="py-2.5 pr-3 tabular-nums text-fg">
                              {fmtPrice(t.last)}
                            </td>
                            <td className="py-2.5 pr-3 tabular-nums text-fg-soft">
                              {t.bid_ask_spread_percentage != null
                                ? `${t.bid_ask_spread_percentage.toFixed(2)}%`
                                : "—"}
                            </td>
                            <td className="py-2.5 pr-3 tabular-nums text-fg-soft">
                              {t.cost_to_move_up_usd != null
                                ? fmtCompact(t.cost_to_move_up_usd)
                                : "—"}
                            </td>
                            <td className="py-2.5 pr-3 tabular-nums text-fg-soft">
                              {t.cost_to_move_down_usd != null
                                ? fmtCompact(t.cost_to_move_down_usd)
                                : "—"}
                            </td>
                            <td className="py-2.5 tabular-nums text-fg-soft">
                              {fmtCompact(t.volume * t.last)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="mt-3 text-[10px] text-fg-faint">
                      Anomalous and stale tickers filtered. Showing top{" "}
                      {tickers.length} by volume. Source: CoinGecko /coins/
                      {"{id}"}.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* ── INSIGHTS TAB ── */}
            {tab === "news" && (
              <div className="px-6 py-5 space-y-3">
                {!data && isLoading && <LoadingPanel rows={4} />}
                {data && insights.length === 0 && (
                  <EmptyPanel title="No insights yet">
                    CoinGecko insights appear when there are notable on-chain
                    events, listings, or transfers for this token.
                  </EmptyPanel>
                )}
                {insights.map((item, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-line bg-base p-4"
                  >
                    <p className="text-sm font-medium text-fg leading-snug">
                      {item.title}
                    </p>
                    {item.description && (
                      <p className="mt-1.5 text-xs leading-5 text-fg-soft">
                        {item.description}
                      </p>
                    )}
                    <p className="mt-2 text-[10px] text-fg-faint">
                      {fmtAgo(item.posted_at)}
                    </p>
                  </div>
                ))}
                {insights.length > 0 && (
                  <p className="text-[10px] text-fg-faint">
                    Source: CoinGecko /insights
                  </p>
                )}
              </div>
            )}
          </div>
          {/* end max-w container */}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Reusable sub-components ── */

function MetricRow({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "positive" | "negative";
}) {
  const valueColor =
    tone === "positive"
      ? "text-positive"
      : tone === "negative"
        ? "text-negative"
        : "text-fg";
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line/60 last:border-0 px-4 py-2.5">
      <span className="text-xs text-fg-faint shrink-0">{label}</span>
      <div className="text-right">
        <span className={`text-sm font-semibold tabular-nums ${valueColor}`}>
          {value}
        </span>
        {sub && <div className={`text-[10px] ${valueColor}`}>{sub}</div>}
      </div>
    </div>
  );
}

function InfoRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line/60 last:border-0 px-4 py-2.5">
      <span className="text-xs text-fg-faint shrink-0 pt-0.5">{label}</span>
      <div className="flex flex-wrap justify-end gap-1.5">{children}</div>
    </div>
  );
}

function LinkPill({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="rounded-lg border border-line bg-raised px-2.5 py-1 text-xs text-fg-soft hover:text-fg hover:border-line-strong transition-colors"
    >
      {children}
    </a>
  );
}
