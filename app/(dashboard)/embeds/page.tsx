"use client";

import { useMemo, useState } from "react";
import { useChart, useSurvival } from "@/lib/api";
import { useEmbedStore } from "@/lib/store/use-embed-store";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { CandlestickChart } from "@/components/charts/CandlestickChart";
import { PriceLineChart } from "@/components/charts/PriceLineChart";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/DataState";
import { fmtPct, fmtPrice } from "@/lib/format";
import { useOrigin } from "@/lib/use-origin";
import { TIMEFRAMES, VALID_CHART_TYPES, type Timeframe, type EmbedChartType } from "@/lib/chart-types";

const COINS = [
  { id: "solana", label: "SOL — Solana" },
  { id: "jupiter-exchange-solana", label: "JUP — Jupiter" },
  { id: "bonk", label: "BONK" },
  { id: "dogwifcoin", label: "WIF — dogwifhat" },
  { id: "render-token", label: "RENDER" },
  { id: "pyth-network", label: "PYTH" },
  { id: "raydium", label: "RAY — Raydium" },
  { id: "jito-governance-token", label: "JTO — Jito" },
];

const CHART_TYPE_LABELS: Record<EmbedChartType, string> = {
  price: "Price (OHLCV candles / line)",
  liquidity: "Liquidity (pool reserves over time)",
  holders: "Holder count over time",
};

export default function EmbedsPage() {
  const {
    kind,
    target,
    chartType,
    embedChartType,
    timeframe,
    theme,
    height,
    showVolume,
    set,
  } = useEmbedStore();

  const [tab, setTab] = useState<"builder" | "gallery">("builder");
  const [copied, setCopied] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [poolInput, setPoolInput] = useState("");

  const { data: survival } = useSurvival();
  const samplePools = useMemo(
    () => (survival?.livePools ?? []).slice(0, 12),
    [survival]
  );

  // Builder preview still uses the legacy /api/chart endpoint for price charts.
  const chartTarget = kind === "coin" ? { coin: target } : { pool: target };
  const { data: chart, error, isLoading } = useChart(
    target && embedChartType === "price" ? chartTarget : null,
    timeframe
  );

  const origin = useOrigin();
  const base = origin ?? "https://your-deployment.example";

  // ── URL for the new /embed/chart route ──
  const embedParams = new URLSearchParams();
  embedParams.set("assetType", kind);
  embedParams.set("chart", embedChartType);
  embedParams.set("range", timeframe);
  embedParams.set("theme", theme);
  embedParams.set("h", String(height));
  if (kind === "coin") {
    embedParams.set("assetId", target);
  } else {
    embedParams.set("network", "solana");
    embedParams.set("address", target);
  }
  if (embedChartType === "price") {
    embedParams.set("vol", String(showVolume));
  }
  const embedUrl = `${base}/embed/chart?${embedParams.toString()}`;

  const iframeSnippet =
    `<iframe\n  src="${embedUrl}"\n  width="100%"\n  height="${height}"\n  frameBorder="0"\n  loading="lazy"\n  style="border-radius:12px;overflow:hidden;border:0"\n  title="${CHART_TYPE_LABELS[embedChartType]} — data by CoinGecko"\n></iframe>`;

  const copy = async () => {
    try { await navigator.clipboard.writeText(iframeSnippet); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* */ }
  };
  const copyUrl = async () => {
    try { await navigator.clipboard.writeText(embedUrl); setCopiedUrl(true); setTimeout(() => setCopiedUrl(false), 2000); } catch { /* */ }
  };

  // Which chart types are valid for the current kind.
  const validChartTypes = VALID_CHART_TYPES[kind];

  // When switching kind, reset embedChartType to something valid.
  const switchKind = (newKind: "coin" | "pool") => {
    const valid = VALID_CHART_TYPES[newKind];
    const nextChart = valid.includes(embedChartType) ? embedChartType : valid[0];
    set({
      kind: newKind,
      embedChartType: nextChart,
      target: newKind === "coin" ? "solana" : (samplePools[0]?.address ?? ""),
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Live Chart studio</h1>
        <p className="mt-1 text-sm text-fg-soft">
          Drop-in charts for newsletters and blog posts. Each embed fetches live data on load
          and refreshes every 60–300 s — no republishing needed.
        </p>
      </div>

      <div className="flex gap-1 border-b border-line pb-px">
        {(["builder", "gallery"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={
              "px-4 py-2 text-sm font-medium transition-colors " +
              (tab === t ? "border-b-2 border-gold text-gold" : "text-fg-faint hover:text-fg")
            }
          >
            {t === "builder" ? "Builder" : "Gallery"}
          </button>
        ))}
      </div>

      {tab === "builder" ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">

          {/* ── LEFT: config panel ── */}
          <div className="space-y-5 xl:col-span-2">
            <Card className="space-y-4">
              <CardTitle>Configuration</CardTitle>

              <Field label="Asset type">
                <div className="flex gap-2">
                  {(["coin", "pool"] as const).map((k) => (
                    <button
                      key={k}
                      onClick={() => switchKind(k)}
                      className={
                        "flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors " +
                        (kind === k
                          ? "border-gold bg-gold/10 text-gold"
                          : "border-line text-fg-soft hover:border-line-strong")
                      }
                    >
                      {k === "coin" ? "Coin" : "Pool"}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-fg-faint">
                  {kind === "coin"
                    ? "CoinGecko aggregated data — works for listed tokens."
                    : "Onchain OHLCV for a specific Solana DEX pool — works for unlisted tokens."}
                </p>
              </Field>

              {kind === "coin" ? (
                <Field label="Coin">
                  <Select value={target} onChange={(e) => set({ target: e.target.value })}>
                    {COINS.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </Select>
                </Field>
              ) : (
                <>
                  <Field label="Pool from live sample">
                    <Select value={target} onChange={(e) => set({ target: e.target.value })}>
                      {samplePools.length === 0 && <option value="">no pools sampled yet</option>}
                      {samplePools.map((p) => (
                        <option key={p.address} value={p.address}>
                          {p.name} · {p.launchpadLabel}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Or paste any Solana pool address">
                    <div className="flex gap-2">
                      <Input
                        value={poolInput}
                        placeholder="base58 pool address"
                        onChange={(e) => setPoolInput(e.target.value)}
                      />
                      <Button
                        variant="ghost"
                        onClick={() => poolInput.trim() && set({ target: poolInput.trim() })}
                      >
                        Use
                      </Button>
                    </div>
                  </Field>
                </>
              )}

              <Field label="Chart type">
                <Select
                  value={embedChartType}
                  onChange={(e) => {
                    const val = e.target.value as EmbedChartType;
                    set({ embedChartType: val, chartType: val === "price" ? "candlestick" : "price" });
                  }}
                >
                  {validChartTypes.map((ct) => (
                    <option key={ct} value={ct}>{CHART_TYPE_LABELS[ct]}</option>
                  ))}
                </Select>
                {embedChartType === "liquidity" || embedChartType === "holders" ? (
                  <p className="mt-1 text-xs text-fg-faint">
                    ⏱ History accumulates with each collector run. The embed shows
                    &ldquo;Not enough historical data&rdquo; until at least two points exist.
                  </p>
                ) : null}
              </Field>

              {embedChartType === "price" && (
                <Field label="Display style">
                  <Select
                    value={chartType}
                    onChange={(e) => set({ chartType: e.target.value as "price" | "candlestick" })}
                  >
                    <option value="candlestick">Candlestick (OHLC)</option>
                    <option value="price">Price line (area)</option>
                  </Select>
                </Field>
              )}

              <Field label="Range">
                <div className="flex gap-2">
                  {TIMEFRAMES.map((tf) => (
                    <Button
                      key={tf}
                      variant={timeframe === tf ? "primary" : "ghost"}
                      onClick={() => set({ timeframe: tf })}
                      className="flex-1 !px-2 !py-1 text-xs"
                    >
                      {tf}
                    </Button>
                  ))}
                </div>
              </Field>

              <Field label="Theme">
                <div className="flex gap-2">
                  {(["dark", "light", "transparent"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => set({ theme: t })}
                      className={
                        "flex-1 rounded-lg border px-3 py-2 text-xs font-medium capitalize transition-colors " +
                        (theme === t
                          ? "border-gold bg-gold/10 text-gold"
                          : "border-line text-fg-soft hover:border-line-strong")
                      }
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </Field>

              <Field label="Height (px)">
                <Input
                  type="number"
                  value={height}
                  min={200}
                  max={800}
                  onChange={(e) =>
                    set({ height: Math.max(200, Math.min(800, Number(e.target.value) || 400)) })
                  }
                />
              </Field>

              {embedChartType === "price" && (
                <label className="flex items-center gap-2 text-sm text-fg-soft">
                  <input
                    type="checkbox"
                    checked={showVolume}
                    onChange={(e) => set({ showVolume: e.target.checked })}
                    className="accent-[var(--accent-gold)]"
                  />
                  Show volume bars
                </label>
              )}
            </Card>

            {/* ── Newsletter note ── */}
            <Card>
              <CardTitle>
                <span className="flex items-center gap-2">📧 Newsletter note</span>
              </CardTitle>
              <p className="text-xs leading-5 text-fg-faint">
                Most email clients block JavaScript and iframes. For newsletters,
                paste the chart URL as a linked image or plain hyperlink. The
                live embed works on any website that allows iframes — not in email.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="ghost" onClick={copyUrl} className="text-xs">
                  {copiedUrl ? "Copied!" : "Copy chart URL"}
                </Button>
              </div>
            </Card>
          </div>

          {/* ── RIGHT: sticky preview + embed code ── */}
          <div className="space-y-4 xl:col-span-3">
            <Card>
              <CardTitle
                right={
                  chart && embedChartType === "price" ? (
                    <Badge tone="gold">
                      {fmtPrice(chart.lastPrice)}
                      {chart.changePct !== null && (
                        <span className={chart.changePct >= 0 ? "text-positive" : "text-negative"}>
                          {fmtPct(chart.changePct)}
                        </span>
                      )}
                    </Badge>
                  ) : embedChartType !== "price" ? (
                    <Badge tone="info">Live preview below</Badge>
                  ) : null
                }
              >
                Preview
                {chart && embedChartType === "price" ? ` · ${chart.label}` : ""}
              </CardTitle>

              {/* Price preview uses local chart data for instant feedback */}
              {embedChartType === "price" ? (
                <div
                  className="overflow-hidden rounded-lg border border-line"
                  style={{ height }}
                >
                  {error ? (
                    <div className="p-4"><ErrorPanel error={error} /></div>
                  ) : isLoading || !chart ? (
                    <div className="p-4"><LoadingPanel rows={6} label="Loading chart" /></div>
                  ) : chart.candles.length === 0 ? (
                    <div className="p-4"><EmptyPanel title="No candles for this target yet" /></div>
                  ) : chartType === "candlestick" ? (
                    <CandlestickChart data={chart.candles} height={height - 2} showVolume={showVolume} />
                  ) : (
                    <PriceLineChart
                      data={chart.series.map((p) => ({ time: p.t, value: p.v }))}
                      height={height - 2}
                    />
                  )}
                </div>
              ) : (
                /* For liquidity/holders, show the actual embed as preview */
                <div
                  className="overflow-hidden rounded-lg border border-line"
                  style={{ height }}
                >
                  {target ? (
                    <iframe
                      src={embedUrl}
                      width="100%"
                      height={height}
                      frameBorder="0"
                      title="embed preview"
                      className="block"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-fg-faint">
                      Select a {kind === "coin" ? "coin" : "pool"} to preview.
                    </div>
                  )}
                </div>
              )}
              {chart && embedChartType === "price" && (
                <p className="mt-2 text-xs text-fg-faint">{chart.attribution}</p>
              )}
            </Card>

            <Card>
              <CardTitle
                right={
                  <Button variant="primary" onClick={copy} className="text-xs">
                    {copied ? "Copied!" : "Copy iframe code"}
                  </Button>
                }
              >
                Embed Code
              </CardTitle>
              <pre className="overflow-x-auto rounded bg-base p-3 font-mono text-xs leading-5 text-fg-soft">
                {iframeSnippet}
              </pre>
              <div className="mt-3 space-y-1 text-xs text-fg-faint">
                <p>Paste this snippet into any blog post or website that allows iframes.</p>
                <p>
                  The chart fetches data on load and refreshes every{" "}
                  {timeframe === "24h" ? "60 s" : "5 min"} — no republishing needed.
                </p>
              </div>
            </Card>

            <Card>
              <CardTitle>Live chart URL</CardTitle>
              <div className="flex items-center gap-2">
                <code className="flex-1 overflow-x-auto rounded bg-base px-3 py-2 font-mono text-xs text-fg-soft">
                  {embedUrl}
                </code>
                <Button variant="ghost" onClick={copyUrl} className="shrink-0 text-xs">
                  {copiedUrl ? "Copied!" : "Copy"}
                </Button>
              </div>
              <p className="mt-2 text-xs text-fg-faint">
                Open this URL directly to test the embed in isolation before pasting the iframe.
              </p>
            </Card>
          </div>
        </div>
      ) : (
        <Gallery />
      )}
    </div>
  );
}

function Gallery() {
  const [tf, setTf] = useState<Timeframe>("7d");
  const origin = useOrigin();

  return (
    <div className="space-y-6">
      {/* Shared timeframe selector */}
      <div className="flex items-center gap-3">
        <span className="text-xs font-medium text-fg-faint">Range</span>
        <div className="flex gap-1.5">
          {TIMEFRAMES.map((t) => (
            <button
              key={t}
              onClick={() => setTf(t)}
              className={
                "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors " +
                (tf === t
                  ? "border-gold bg-gold/10 text-gold"
                  : "border-line text-fg-soft hover:border-line-strong hover:text-fg")
              }
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Full-width stacked cards */}
      {COINS.map((c) => (
        <GalleryCard key={c.id} coinId={c.id} label={c.label} timeframe={tf} origin={origin} />
      ))}
    </div>
  );
}

function GalleryCard({
  coinId,
  label,
  timeframe,
  origin,
}: {
  coinId: string;
  label: string;
  timeframe: Timeframe;
  origin: string | null;
}) {
  const { data, error, isLoading } = useChart({ coin: coinId }, timeframe);
  const [copied, setCopied] = useState(false);

  const base = origin ?? "https://your-deployment.example";
  const embedUrl = `${base}/embed/chart?assetType=coin&assetId=${coinId}&chart=price&range=${timeframe}&theme=dark&h=320&vol=true`;
  const snippet = `<iframe src="${embedUrl}" width="100%" height="320" frameBorder="0" loading="lazy" style="border-radius:12px;overflow:hidden;border:0" title="${label} chart — data by CoinGecko"></iframe>`;

  const copy = async () => {
    try { await navigator.clipboard.writeText(snippet); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* */ }
  };

  return (
    <Card>
      {/* Header row */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-baseline gap-3">
          <span className="text-sm font-semibold text-fg">{label}</span>
          {data && (
            <>
              <span className="tnum font-mono text-sm text-fg-soft">
                {fmtPrice(data.lastPrice)}
              </span>
              {data.changePct !== null && (
                <Badge tone={data.changePct >= 0 ? "positive" : "negative"}>
                  {fmtPct(data.changePct)}
                </Badge>
              )}
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={copy}
            className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-fg-soft transition-colors hover:border-line-strong hover:text-fg"
          >
            {copied ? "Copied!" : "Copy iframe"}
          </button>
          {origin && (
            <a
              href={embedUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-fg-soft transition-colors hover:border-line-strong hover:text-fg"
            >
              Open ↗
            </a>
          )}
        </div>
      </div>

      {/* Full-width chart */}
      <div className="overflow-hidden rounded-lg border border-line">
        {error ? (
          <div className="p-4"><ErrorPanel error={error} /></div>
        ) : isLoading || !data ? (
          <div className="p-4"><LoadingPanel rows={5} /></div>
        ) : data.candles.length === 0 ? (
          <div className="p-4"><EmptyPanel title="No candles yet" /></div>
        ) : (
          <CandlestickChart data={data.candles} height={280} showVolume />
        )}
      </div>

      {data && (
        <p className="mt-2 text-[11px] text-fg-faint">{data.attribution}</p>
      )}
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-fg-soft">{label}</label>
      {children}
    </div>
  );
}
