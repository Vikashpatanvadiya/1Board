"use client";

import { useState } from "react";
import Link from "next/link";
import { useTreasury } from "@/lib/api";
import { computeRisk, riskHeadline } from "@/lib/risk-score";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Gauge } from "@/components/ui/Gauge";
import { Table, Td, Tr } from "@/components/ui/Table";
import { ErrorPanel, LoadingPanel } from "@/components/ui/DataState";
import { WalletPosition } from "@/components/solana/WalletPosition";
import {
  fmtAgo,
  fmtCompact,
  fmtPctOrDash,
  fmtPrice,
  fmtUnits,
} from "@/lib/format";
import type { Entity } from "@/lib/types";

type CoinFilter = "solana" | "bitcoin" | "ethereum" | "all";

const FILTERS: { id: CoinFilter; label: string }[] = [
  { id: "solana", label: "SOL" },
  { id: "bitcoin", label: "BTC" },
  { id: "ethereum", label: "ETH" },
  { id: "all", label: "All" },
];

function holdsCoin(entity: Entity, coin: CoinFilter) {
  return coin === "all" || entity.holdings.some((h) => h.coinId === coin);
}

export default function TreasuryPage() {
  const { data, error, isLoading, mutate } = useTreasury();
  const [filter, setFilter] = useState<CoinFilter>("solana");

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
          <LoadingPanel rows={8} label="Loading treasury data" />
        </Card>
      </div>
    );
  }

  const { meta, entities } = data;
  const filtered = entities.filter((e) => holdsCoin(e, filter));

  // Most underwater positions first — that is the story in this market.
  const ranked = filtered
    .map((e) => ({ entity: e, risk: computeRisk(e) }))
    .sort((a, b) => {
      if (a.risk.unknown !== b.risk.unknown) return a.risk.unknown ? 1 : -1;
      // Most underwater first: recovery needed outranks any remaining cushion.
      const score = (r: typeof a.risk) =>
        r.recoveryNeededPct !== null
          ? -r.recoveryNeededPct
          : (r.drawdownBufferPct ?? 0);
      return score(a.risk) - score(b.risk);
    });

  const worst = ranked.filter((r) => !r.risk.unknown).slice(0, 4);

  return (
    <div className="space-y-6">
      <Header />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {meta.coins.map((c) => (
          <div key={c.coinId} className="rounded-xl border border-line bg-panel p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wide text-fg-faint">
                {c.coin} held by public companies
              </span>
              <Badge tone="neutral">{c.companyCount} cos</Badge>
            </div>
            <div className="tnum mt-1 text-xl font-bold text-fg">
              {fmtCompact(c.totalValueUsd)}
            </div>
            <div className="mt-0.5 text-xs text-fg-soft">
              {fmtUnits(c.totalHoldings)} {c.coin} · {c.marketCapDominance}% of supply
            </div>
            <div className="mt-0.5 text-xs text-fg-faint">
              spot {fmtPrice(c.price)}
            </div>
          </div>
        ))}
      </div>

      <Card>
        <CardTitle>How risk is scored here</CardTitle>
        <p className="text-sm leading-6 text-fg-soft">{meta.methodology}</p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-fg-faint">
          <span>
            Entities <span className="text-fg-soft">{meta.entityCount}</span>
          </span>
          <span>
            With cost basis on file{" "}
            <span className="text-fg-soft">{meta.withCostBasis}</span>
          </span>
          <span>Snapshot {fmtAgo(meta.capturedAt)}</span>
        </div>
      </Card>

      <WalletPosition
        entities={entities}
        solTotals={meta.coins.find((c) => c.coinId === "solana")}
      />

      <div className="flex flex-wrap gap-1 border-b border-line pb-px">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={
              "px-4 py-2 text-sm font-medium transition-colors " +
              (filter === f.id
                ? "border-b-2 border-gold text-gold"
                : "text-fg-faint hover:text-fg")
            }
          >
            {f.label}
            <span className="ml-1.5 text-xs text-fg-faint">
              {entities.filter((e) => holdsCoin(e, f.id)).length}
            </span>
          </button>
        ))}
      </div>

      {worst.length > 0 && (
        <div>
          <h2 className="mb-3 text-sm font-semibold text-fg">
            Furthest from break-even
          </h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {worst.map(({ entity, risk }) => (
              <Link key={entity.id} href={`/treasury/${entity.id}`}>
                <Card className="flex h-full flex-col items-center gap-2 text-center transition-colors hover:bg-raised">
                  <Gauge
                    value={Math.round(risk.riskScore)}
                    label={riskHeadline(risk).value}
                  />
                  <span className="text-sm font-medium text-fg">{entity.name}</span>
                  <Badge tone={risk.scoreColor}>{risk.scoreLabel}</Badge>
                  <span className="text-xs text-fg-faint">
                    {riskHeadline(risk).caption}
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      )}

      <Card>
        <CardTitle
          right={
            <span className="text-xs text-fg-faint">
              {ranked.length} entities, thinnest cushion first
            </span>
          }
        >
          Entity Leaderboard
        </CardTitle>
        <Table
          head={[
            "Entity",
            "Holdings",
            "Value",
            "Cost Basis",
            "P&L",
            "P&L %",
            "To break even",
          ]}
          minWidth={820}
        >
          {ranked.map(({ entity, risk }, i) => (
            <Tr key={entity.id} dark={i % 2 === 1}>
              <Td>
                <Link
                  href={`/treasury/${entity.id}`}
                  className="font-medium text-gold hover:underline"
                >
                  {entity.name}
                </Link>
                {entity.ticker && (
                  <span className="ml-1.5 font-mono text-xs text-fg-faint">
                    {entity.ticker}
                  </span>
                )}
              </Td>
              <Td className="whitespace-nowrap text-xs text-fg-soft">
                {entity.holdings
                  .slice(0, 2)
                  .map((h) => `${fmtUnits(h.amount)} ${h.coin}`)
                  .join(" · ")}
                {entity.holdings.length > 2 && (
                  <span className="text-fg-faint">
                    {" "}
                    +{entity.holdings.length - 2}
                  </span>
                )}
              </Td>
              <Td className="tnum text-fg-soft">{fmtCompact(entity.totalValue)}</Td>
              <Td className="tnum text-fg-soft">
                {entity.totalCostBasis === null ? (
                  <span className="text-fg-faint">unknown</span>
                ) : (
                  fmtCompact(entity.totalCostBasis)
                )}
              </Td>
              <Td>
                {entity.unrealizedPnl === null ? (
                  <span className="text-fg-faint">—</span>
                ) : (
                  <span
                    className={
                      entity.unrealizedPnl >= 0 ? "text-positive" : "text-negative"
                    }
                  >
                    {fmtCompact(entity.unrealizedPnl)}
                  </span>
                )}
              </Td>
              <Td>
                {entity.pnlPct === null ? (
                  <span className="text-fg-faint">—</span>
                ) : (
                  <Badge tone={entity.pnlPct >= 0 ? "positive" : "negative"}>
                    {fmtPctOrDash(entity.pnlPct)}
                  </Badge>
                )}
              </Td>
              <Td>
                {risk.unknown ? (
                  <span className="text-xs text-fg-faint">no cost basis</span>
                ) : (
                  <span className="flex items-center gap-2">
                    <span
                      className={
                        "tnum text-xs " +
                        (risk.recoveryNeededPct !== null
                          ? "text-negative"
                          : "text-positive")
                      }
                    >
                      {riskHeadline(risk).value}
                    </span>
                    <span className="text-xs text-fg-faint">{risk.scoreLabel}</span>
                  </span>
                )}
              </Td>
            </Tr>
          ))}
        </Table>
        <p className="mt-3 text-xs leading-5 text-fg-faint">
          For a position above cost this column shows how far the asset can fall
          before it goes underwater; for one already below cost it shows the rise
          needed to get back to break-even. Entities whose filings carry no entry
          value are shown as unknown rather than assumed to be at zero cost.
        </p>
      </Card>
    </div>
  );
}

function Header() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">
        Company holdings Tracker
      </h1>
      <p className="mt-1 text-sm text-fg-soft">
        Public companies holding SOL, BTC and ETH — what they paid, what it is
        worth now, and how far it can fall before they are underwater.
      </p>
    </div>
  );
}
