"use client";

import { NarrativeShare } from "@/components/modules/narratives/NarrativeShare";
import { useState } from "react";
import { useNarratives } from "@/lib/api";
import { SECTOR_COLORS, SECTOR_DESCRIPTIONS, type Sector } from "@/lib/sector-mapping";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle } from "@/components/ui/Card";
import { Sparkline } from "@/components/charts/Sparkline";
import { StackedAreaChart } from "@/components/charts/StackedAreaChart";
import { MomentumBars } from "@/components/charts/MomentumBars";
import { SectorDonut } from "@/components/charts/SectorDonut";
import { ShareWaterfall } from "@/components/charts/ShareWaterfall";
import { DominantNarrativeCard } from "@/components/modules/narratives/DominantNarrativeCard";
import { OnChainProofBadge } from "@/components/modules/narratives/OnChainProofBadge";
import { Table, Td, Tr } from "@/components/ui/Table";
import { ErrorPanel, LoadingPanel } from "@/components/ui/DataState";
import { fmtAgo, fmtCompact, fmtPct, fmtPp, fmtPrice } from "@/lib/format";
import { NewsFeed } from "@/components/modules/market/NewsFeed";

export default function NarrativesPage() {
  const { data, error, isLoading, mutate } = useNarratives();
  const [sector, setSector] = useState<string | null>(null);

  if (error && !data) {
    return (
      <div className="space-y-6">
        <Header />
        <ErrorPanel error={error} onRetry={() => mutate()} />
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Header />
        <Card>
          <LoadingPanel rows={6} label="Loading sector data" />
        </Card>
      </div>
    );
  }

  const { meta, weeks, wow, tokensBySector, note, dominantSector, rotationScore, memoTxid } = data;
  const active = sector ?? wow[0]?.sector ?? "DeFi";
  const tokens = tokensBySector[active] ?? [];
  const activeRow = wow.find((w) => w.sector === active);

  // Rotation leaders, by share change rather than price change.
  const rotating = wow
    .filter((w) => w.shareChange7dPp !== null)
    .slice()
    .sort((a, b) => (b.shareChange7dPp ?? 0) - (a.shareChange7dPp ?? 0));

  // ISO week string for the proof badge.
  const isoWeek = (() => {
    const d = new Date(meta.capturedAt);
    const thu = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    thu.setUTCDate(thu.getUTCDate() + 4 - (thu.getUTCDay() || 7));
    const ys = new Date(Date.UTC(thu.getUTCFullYear(), 0, 1));
    const wk = Math.ceil(((thu.valueOf() - ys.valueOf()) / 86_400_000 + 1) / 7);
    return `${thu.getUTCFullYear()}-W${String(wk).padStart(2, "0")}`;
  })();

  return (
    <div className="space-y-6">
      <Header />

      {/* ── Stat tiles ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile
          label="Tracked Universe"
          value={fmtCompact(meta.universeMarketCap)}
          sub={`${meta.coinsTracked} Solana-native tokens`}
        />
        <Tile
          label="Rotating Into"
          value={rotating[0]?.sector ?? "—"}
          sub={
            rotating[0]?.shareChange7dPp != null
              ? `${fmtPp(rotating[0].shareChange7dPp)} share in 7d`
              : "needs 7d of data"
          }
        />
        <Tile
          label="Rotating Out Of"
          value={rotating[rotating.length - 1]?.sector ?? "—"}
          sub={
            rotating[rotating.length - 1]?.shareChange7dPp != null
              ? `${fmtPp(rotating[rotating.length - 1].shareChange7dPp!)} share in 7d`
              : "needs 7d of data"
          }
        />
        <Tile
          label="Snapshot"
          value={fmtAgo(meta.capturedAt)}
          sub={
            meta.unmatchedIds.length > 0
              ? `${meta.unmatchedIds.length} curated ids unresolved`
              : "all curated ids resolved"
          }
        />
      </div>

      {/* ── Dominant narrative card + rotation score ── */}
      <DominantNarrativeCard
        dominantSector={dominantSector}
        rotationScore={rotationScore}
        wow={wow}
      />

      {/* ── Pie + Waterfall row ── */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardTitle
            right={
              <span className="text-xs text-fg-faint">
                current share of tracked universe
              </span>
            }
          >
            Where market value sits
          </CardTitle>
          <SectorDonut data={wow} />
        </Card>

        <Card>
          <CardTitle
            right={
              <span className="text-xs text-fg-faint">
                7d percentage-point change
              </span>
            }
          >
            Where share is moving
          </CardTitle>
          <ShareWaterfall data={wow} />
        </Card>
      </div>

      {/* ── Trend chart + momentum ── */}
      <div className="grid grid-cols-1 gap-6">
        <Card>
          <CardTitle
            right={
              <span className="text-xs text-fg-faint">
                share of tracked universe over time
              </span>
            }
          >
            The allocation over time
          </CardTitle>
          <StackedAreaChart data={weeks} />
          <p className="mt-3 text-xs leading-5 text-fg-faint">
            {meta.methodology}
          </p>
        </Card>

        <Card>
          <CardTitle right={<span className="text-xs text-fg-faint">7d, cap-weighted</span>}>
            Sector Momentum
          </CardTitle>
          <MomentumBars data={wow} />
        </Card>
      </div>

      {/* ── WoW table + weekly note ── */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardTitle right={<span className="text-xs text-fg-faint">click a row to drill in</span>}>
            Rotation, Week over Week
          </CardTitle>
          <Table
            head={["Sector", "Market Cap", "Share", "Share Δ 7d", "7d Price", "24h Vol", "Tokens"]}
            minWidth={640}
          >
            {wow.map((w, i) => (
              <Tr
                key={w.sector}
                dark={i % 2 === 1}
                onClick={() => setSector(w.sector)}
              >
                <Td>
                  <span className="flex items-center gap-2 font-medium text-fg">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: SECTOR_COLORS[w.sector] }}
                    />
                    {w.sector}
                  </span>
                </Td>
                <Td className="text-fg-soft">{fmtCompact(w.marketCap)}</Td>
                <Td className="tnum text-fg-soft">{w.dominancePct}%</Td>
                <Td>
                  {w.shareChange7dPp === null ? (
                    <span className="text-fg-faint">—</span>
                  ) : (
                    <Badge tone={w.shareChange7dPp >= 0 ? "positive" : "negative"}>
                      {fmtPp(w.shareChange7dPp)}
                    </Badge>
                  )}
                </Td>
                <Td className={w.change7dPct >= 0 ? "text-positive" : "text-negative"}>
                  {fmtPct(w.change7dPct)}
                </Td>
                <Td className="text-fg-soft">{fmtCompact(w.volume)}</Td>
                <Td className="tnum text-fg-faint">{w.coinCount}</Td>
              </Tr>
            ))}
          </Table>
          <p className="mt-3 text-xs leading-5 text-fg-faint">
            Share Δ is the percentage-point move in each sector&apos;s slice of the
            tracked universe — a sector can fall in price and still gain share.
            Volume change needs two collector runs a day apart and is omitted
            until then rather than shown as zero.
          </p>
        </Card>

        <Card>
          <CardTitle
            right={
              <div className="flex items-center gap-2">
                {process.env.NEXT_PUBLIC_OPENAI_ENABLED === "true" ? (
                  <Badge tone="positive">AI-written</Badge>
                ) : (
                  <Badge tone="gold">auto-written</Badge>
                )}
                <OnChainProofBadge memoTxid={memoTxid ?? null} week={isoWeek} />
              </div>
            }
          >
            Weekly Note
          </CardTitle>
          <div className="whitespace-pre-line text-sm leading-6 text-fg-soft">
            {note}
          </div>
        </Card>
      </div>

      {/* ── Sector drill-down ── */}
      <Card>
        <CardTitle
          right={
            <Badge tone="info">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: SECTOR_COLORS[active] }}
              />
              {active}
              {activeRow && <> · {activeRow.coinCount} tokens</>}
            </Badge>
          }
        >
          Sector Drill-Down
        </CardTitle>

        <p className="mb-4 text-xs text-fg-faint">
          {SECTOR_DESCRIPTIONS[active as Sector]}
        </p>

        <Table
          head={["#", "Token", "Price", "Market Cap", "24h", "7d", "Trend (7d)"]}
          minWidth={640}
        >
          {tokens.map((t, i) => (
            <Tr key={t.id} dark={i % 2 === 1}>
              <Td className="text-fg-faint">{i + 1}</Td>
              <Td>
                <span className="font-medium text-fg">{t.name}</span>{" "}
                <span className="font-mono text-xs text-fg-faint">${t.symbol}</span>
              </Td>
              <Td className="tnum text-fg-soft">{fmtPrice(t.price)}</Td>
              <Td className="text-fg-soft">{fmtCompact(t.marketCap)}</Td>
              <Td className={t.change24hPct >= 0 ? "text-positive" : "text-negative"}>
                {fmtPct(t.change24hPct)}
              </Td>
              <Td>
                <Badge tone={t.change7dPct >= 0 ? "positive" : "negative"}>
                  {fmtPct(t.change7dPct)}
                </Badge>
              </Td>
              <Td>
                <div className="w-28">
                  {t.spark.length > 1 ? (
                    <Sparkline
                      data={t.spark}
                      color={t.change7dPct >= 0 ? "var(--positive)" : "var(--negative)"}
                      height={28}
                    />
                  ) : (
                    <span className="text-xs text-fg-faint">no series</span>
                  )}
                </div>
              </Td>
            </Tr>
          ))}
        </Table>
      </Card>

      {meta.unmatchedIds.length > 0 && (
        <Card>
          <CardTitle>Unresolved coin ids</CardTitle>
          <p className="text-sm text-fg-soft">
            These curated ids returned no data and are excluded from every figure
            above, so sector totals understate by whatever they represent.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {meta.unmatchedIds.map((id) => (
              <code
                key={id}
                className="rounded bg-raised px-2 py-1 font-mono text-xs text-fg-faint"
              >
                {id}
              </code>
            ))}
          </div>
        </Card>
      )}

      <NarrativeShare data={data} />
      {/* Pro: Crypto News feed */}
      <NewsFeed limit={12} />
    </div>
  );
}

function Tile({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="control-card flex flex-col gap-2 p-5">
      <div className="text-[11px] font-medium uppercase tracking-wide text-fg-faint">
        {label}
      </div>
      <div className="tnum font-mono text-2xl font-normal tracking-tight text-fg">{value}</div>
      <div className="mt-0.5 text-xs text-fg-soft">{sub}</div>
    </div>
  );
}

function Header() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">
        Sector rotation Tracker
      </h1>
      <p className="mt-1 text-sm text-fg-soft">
        Which Solana sectors are gaining and losing share of the market — and
        which tokens are driving it.
      </p>
    </div>
  );
}
