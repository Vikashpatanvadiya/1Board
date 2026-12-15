"use client";

import { useParams } from "next/navigation";

import { useMemo } from "react";
import Link from "next/link";
import { useChart, useTreasury } from "@/lib/api";
import { bufferLabel, computeRisk, holdingRisk, riskHeadline } from "@/lib/risk-score";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Gauge } from "@/components/ui/Gauge";
import { StatTile } from "@/components/ui/StatTile";
import { Table, Td, Tr } from "@/components/ui/Table";
import { HoldingsDonut } from "@/components/charts/HoldingsDonut";
import {
  TreasuryValueChart,
  type TreasuryValuePoint,
} from "@/components/charts/TreasuryValueChart";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/DataState";
import {
  fmtCompact,
  fmtPctOrDash,
  fmtPrice,
  fmtUnits,
} from "@/lib/format";

export default function EntityDetailPage() {
  const { entityId } = useParams<{ entityId: string }>();
  const { data, error, isLoading, mutate } = useTreasury();

  const entity = data?.entities.find((e) => e.id === entityId) ?? null;
  const primary = entity?.holdings[0] ?? null;

  // Price history for the largest holding. Only three coins exist across every
  // entity, so these responses are shared and cached.
  const { data: chart } = useChart(
    primary ? { coin: primary.coinId } : null,
    "90d"
  );

  const history = useMemo<TreasuryValuePoint[]>(() => {
    if (!chart || !primary) return [];
    return chart.series.map((p) => ({
      // The 90d series is daily, so `t` is already a "YYYY-MM-DD" label.
      t: String(p.t),
      value: p.v * primary.amount,
      costBasis: primary.costBasis,
    }));
  }, [chart, primary]);

  if (error && !data) {
    return (
      <div className="space-y-6">
        <BackLink />
        <ErrorPanel error={error} onRetry={() => mutate()} />
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <BackLink />
        <Card>
          <LoadingPanel rows={6} label="Loading entity" />
        </Card>
      </div>
    );
  }

  if (!entity) {
    return (
      <div className="space-y-6">
        <BackLink />
        <EmptyPanel title="No such entity">
          <p>
            CoinGecko reports no public treasury holdings under{" "}
            <code className="font-mono">{entityId}</code>. It may have been
            removed since this snapshot, or the link may be stale.
          </p>
        </EmptyPanel>
      </div>
    );
  }

  const risk = computeRisk(entity);
  const headline = riskHeadline(risk);

  return (
    <div className="space-y-6">
      <BackLink />

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{entity.name}</h1>
        {entity.ticker && (
          <span className="font-mono text-sm text-fg-faint">{entity.ticker}</span>
        )}
        <Badge tone="info">{entity.country}</Badge>
        <Badge tone={risk.scoreColor}>{risk.scoreLabel}</Badge>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatTile label="Holdings Value" value={fmtCompact(entity.totalValue)} />
        <StatTile
          label="Cost Basis"
          value={
            entity.totalCostBasis === null
              ? "unknown"
              : fmtCompact(entity.totalCostBasis)
          }
          sub={entity.totalCostBasis === null ? "not in filings" : undefined}
        />
        <StatTile
          label="Unrealized P&L"
          value={
            entity.unrealizedPnl === null
              ? "—"
              : fmtCompact(entity.unrealizedPnl)
          }
          sub={
            entity.unrealizedPnl === null ? undefined : (
              <span
                className={
                  entity.unrealizedPnl >= 0 ? "text-positive" : "text-negative"
                }
              >
                {fmtPctOrDash(entity.pnlPct)}
              </span>
            )
          }
        />
        <StatTile
          label={
            risk.recoveryNeededPct !== null ? "To Break Even" : "Cushion to Cost"
          }
          value={headline.value}
          sub={bufferLabel(risk)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="flex flex-col items-center justify-center gap-3 text-center">
          <CardTitle>Risk Score</CardTitle>
          <Gauge value={Math.round(risk.riskScore)} label={headline.value} />
          <p className="text-sm text-fg-soft">{risk.scoreLabel}</p>
          <p className="max-w-xs text-xs leading-5 text-fg-faint">
            {risk.unknown
              ? "No cost basis on file, so no break-even can be computed. The score is not a judgement about the company."
              : `${headline.value} ${headline.caption} — ${bufferLabel(
                  risk
                ).toLowerCase()}.`}
          </p>
        </Card>

        <Card>
          <CardTitle right={<Badge tone="neutral">{entity.holdings.length} assets</Badge>}>
            Holdings Breakdown
          </CardTitle>
          <HoldingsDonut data={entity.holdings} />
          <div className="mt-3 space-y-1">
            {entity.holdings.map((h) => (
              <div
                key={h.coinId}
                className="flex items-center justify-between text-xs"
              >
                <span className="text-fg-soft">{h.coin}</span>
                <span className="tnum font-mono text-fg-soft">
                  {fmtUnits(h.amount)} · {fmtCompact(h.value)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <CardTitle
          right={
            primary && (
              <Badge tone="gold">
                {primary.coin} · break-even{" "}
                {primary.breakEvenPrice ? fmtPrice(primary.breakEvenPrice) : "n/a"}
              </Badge>
            )
          }
        >
          Holdings Value vs Cost Basis — 90 days
        </CardTitle>
        {history.length > 0 ? (
          <>
            <TreasuryValueChart data={history} />
            <p className="mt-3 text-xs leading-5 text-fg-faint">
              Current unit count applied to historical {primary?.coin} prices.
              CoinGecko&apos;s treasury endpoint reports aggregate holdings and
              entry value but no purchase dates, so this is not a purchase
              timeline — where the gold area sits below the dashed line, the
              position is underwater.
            </p>
          </>
        ) : primary?.costBasis === null ? (
          <EmptyPanel title="No cost basis on file">
            CoinGecko has no entry value for this entity, so there is no
            break-even to plot against.
          </EmptyPanel>
        ) : (
          <LoadingPanel rows={5} label="Loading price history" />
        )}
      </Card>

      <Card>
        <CardTitle>Per-Asset Position</CardTitle>
        <Table
          head={[
            "Asset",
            "Units",
            "Spot",
            "Value",
            "Cost Basis",
            "Break-even",
            "P&L %",
            "Supply %",
          ]}
          minWidth={820}
        >
          {entity.holdings.map((h, i) => {
            const hr = holdingRisk(h);
            return (
              <Tr key={h.coinId} dark={i % 2 === 1}>
                <Td className="font-medium text-fg">{h.coin}</Td>
                <Td className="tnum font-mono text-fg-soft">{fmtUnits(h.amount)}</Td>
                <Td className="tnum text-fg-soft">{fmtPrice(h.price)}</Td>
                <Td className="tnum text-fg-soft">{fmtCompact(h.value)}</Td>
                <Td className="tnum text-fg-soft">
                  {h.costBasis === null ? (
                    <span className="text-fg-faint">unknown</span>
                  ) : (
                    fmtCompact(h.costBasis)
                  )}
                </Td>
                <Td className="tnum text-fg-soft">
                  {h.breakEvenPrice === null ? (
                    <span className="text-fg-faint">—</span>
                  ) : (
                    fmtPrice(h.breakEvenPrice)
                  )}
                </Td>
                <Td>
                  {h.pnlPct === null ? (
                    <span className="text-fg-faint">—</span>
                  ) : (
                    <Badge tone={h.pnlPct >= 0 ? "positive" : "negative"}>
                      {fmtPctOrDash(h.pnlPct)}
                    </Badge>
                  )}
                </Td>
                <Td className="tnum text-fg-faint">
                  {h.supplyPct ? `${h.supplyPct}%` : "—"}
                  {!hr.unknown && (
                    <span className="ml-2 text-[10px] uppercase tracking-wide">
                      {hr.scoreLabel}
                    </span>
                  )}
                </Td>
              </Tr>
            );
          })}
        </Table>
      </Card>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/treasury">
      <Button variant="ghost">&larr; Treasury</Button>
    </Link>
  );
}
