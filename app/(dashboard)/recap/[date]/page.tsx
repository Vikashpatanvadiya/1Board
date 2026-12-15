"use client";

import { useParams } from "next/navigation";

import { RecapStudio } from "@/components/modules/recap/RecapStudio";
import { useState } from "react";
import Link from "next/link";
import { useRecap } from "@/lib/api";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { StatTile } from "@/components/ui/StatTile";
import { Table, Td, Tr } from "@/components/ui/Table";
import {
  EmptyPanel,
  ErrorPanel,
  LoadingPanel,
} from "@/components/ui/DataState";
import { fmtAgo, fmtCompact, fmtPct, fmtPrice } from "@/lib/format";

export default function RecapDetailPage() {
  const { date } = useParams<{ date: string }>();
  const { data: recap, error, isLoading, mutate } = useRecap(date);
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  };

  if (error) {
    return (
      <div className="space-y-6">
        <Head date={date} />
        {error.status === 404 ? (
          <EmptyPanel title={`No recap stored for ${date}`}>
            <p>{error.message}</p>
          </EmptyPanel>
        ) : (
          <ErrorPanel error={error} onRetry={() => mutate()} />
        )}
      </div>
    );
  }

  if (isLoading || !recap) {
    return (
      <div className="space-y-6">
        <Head date={date} />
        <Card>
          <LoadingPanel rows={6} label="Loading recap" />
        </Card>
      </div>
    );
  }

  const scriptText = recap.videoScript
    .map((s) => `[${s.time}] ${s.label}\n${s.text}`)
    .join("\n\n");
  const threadText = recap.xThread
    .map((t, i) => `${i + 1}/${recap.xThread.length}\n${t}`)
    .join("\n\n---\n\n");

  return (
    <div className="space-y-6">
      <Head date={date} />
      <RecapStudio key={recap.date} recap={recap} />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatTile
          label="SOL Price"
          value={fmtPrice(recap.solPrice)}
          sub={
            <span
              className={
                recap.solChange24h >= 0 ? "text-positive" : "text-negative"
              }
            >
              {fmtPct(recap.solChange24h)} 24h
            </span>
          }
        />
        <StatTile
          label="SOL Market Cap"
          value={fmtCompact(recap.solMarketCap)}
          sub={`${recap.solDominancePct.toFixed(2)}% of total`}
        />
        <StatTile
          label="Global Market Cap"
          value={fmtCompact(recap.globalMarketCap)}
          sub={
            <span
              className={
                recap.globalMarketCapChange24h >= 0
                  ? "text-positive"
                  : "text-negative"
              }
            >
              {fmtPct(recap.globalMarketCapChange24h)} 24h
            </span>
          }
        />
        <StatTile
          label="Tracked Universe"
          value={fmtCompact(recap.trackedUniverseMarketCap)}
          sub="Solana-native tokens"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardTitle right={<Badge tone="positive">24h</Badge>}>
            Gainers
          </CardTitle>
          {recap.gainers.length ? (
            <Table head={["Token", "Price", "24h"]}>
              {recap.gainers.map((t, i) => (
                <Tr key={t.id} dark={i % 2 === 1}>
                  <Td>
                    <span className="font-medium text-fg">{t.name}</span>{" "}
                    <span className="font-mono text-xs text-fg-faint">
                      ${t.symbol}
                    </span>
                  </Td>
                  <Td className="tnum text-fg-soft">{fmtPrice(t.price)}</Td>
                  <Td className="text-positive">{fmtPct(t.change24h)}</Td>
                </Tr>
              ))}
            </Table>
          ) : (
            <EmptyPanel title="Nothing was up on the day" />
          )}
        </Card>

        <Card>
          <CardTitle right={<Badge tone="negative">24h</Badge>}>
            Decliners
          </CardTitle>
          {recap.losers.length ? (
            <Table head={["Token", "Price", "24h"]}>
              {recap.losers.map((t, i) => (
                <Tr key={t.id} dark={i % 2 === 1}>
                  <Td>
                    <span className="font-medium text-fg">{t.name}</span>{" "}
                    <span className="font-mono text-xs text-fg-faint">
                      ${t.symbol}
                    </span>
                  </Td>
                  <Td className="tnum text-fg-soft">{fmtPrice(t.price)}</Td>
                  <Td className="text-negative">{fmtPct(t.change24h)}</Td>
                </Tr>
              ))}
            </Table>
          ) : (
            <EmptyPanel title="Nothing was down on the day" />
          )}
        </Card>
      </div>

      {recap.newPools.length > 0 && (
        <Card>
          <CardTitle
            right={<Badge tone="info">{recap.newPools.length} pools</Badge>}
          >
            New Pools in the Sample
          </CardTitle>
          <Table
            head={["Pool", "Launchpad", "Liquidity", "24h Volume"]}
            minWidth={560}
          >
            {recap.newPools.map((p, i) => (
              <Tr key={p.address} dark={i % 2 === 1}>
                <Td className="font-medium text-fg">{p.name}</Td>
                <Td>
                  <Badge tone="neutral">{p.launchpad}</Badge>
                </Td>
                <Td className="tnum text-fg-soft">{fmtCompact(p.liquidity)}</Td>
                <Td className="tnum text-fg-soft">
                  {fmtCompact(p.volume24hUsd)}
                </Td>
              </Tr>
            ))}
          </Table>
        </Card>
      )}

      <Card>
        <CardTitle
          right={
            <Button
              variant="primary"
              onClick={() => copy("script", scriptText)}
              className="text-xs"
            >
              {copied === "script" ? "Copied" : "Copy script"}
            </Button>
          }
        >
          60-Second Video Script
        </CardTitle>
        <div className="space-y-3">
          {recap.videoScript.map((seg) => (
            <div
              key={seg.time}
              className="rounded-lg border border-line bg-base p-3"
            >
              <div className="mb-1 flex items-center gap-2">
                <span className="font-mono text-xs text-gold">{seg.time}</span>
                <Badge tone="gold">{seg.label}</Badge>
              </div>
              <p className="text-sm leading-6 text-fg-soft">{seg.text}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardTitle
          right={
            <Button
              variant="primary"
              onClick={() => copy("thread", threadText)}
              className="text-xs"
            >
              {copied === "thread" ? "Copied" : "Copy thread"}
            </Button>
          }
        >
          X Thread
        </CardTitle>
        <div className="space-y-3">
          {recap.xThread.map((tweet, i) => (
            <div
              key={i}
              className="whitespace-pre-line rounded-lg border border-line bg-base p-3 text-sm leading-6 text-fg-soft"
            >
              <span className="mr-2 font-bold text-gold">
                {i + 1}/{recap.xThread.length}
              </span>
              {tweet}
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardTitle>How this was written</CardTitle>
        <p className="text-sm leading-6 text-fg-soft">{recap.generator}</p>
        <p className="mt-2 text-xs text-fg-faint">
          Captured {fmtAgo(recap.capturedAt)} · Data by CoinGecko
        </p>
      </Card>
    </div>
  );
}

function Head({ date }: { date: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link href="/recap">
        <Button variant="ghost">&larr; Archive</Button>
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Recap · {date}</h1>
    </div>
  );
}
