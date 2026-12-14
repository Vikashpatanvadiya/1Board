"use client";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  ScanLine,
  Bookmark,
  Play,
} from "lucide-react";
import { useSurvival } from "@/lib/api";
import { StatTile } from "@/components/ui/StatTile";
import { RadarTable } from "@/components/modules/RadarTable";
import { OverviewMarket } from "@/components/modules/OverviewMarket";
import { Button } from "@/components/primitives/button";
import { useGuide } from "@/components/onboarding/ProductGuide";
import { Term } from "@/components/onboarding/Term";
import { fmtNum } from "@/lib/format";
export default function OverviewPage() {
  const { data: study } = useSurvival();
  const { startTour } = useGuide();
  const sevenDay = study?.overall.rates.find((rate) => rate.label === "7d");
  const captured = study?.meta.capturedAt
    ? new Date(study.meta.capturedAt).toLocaleDateString("en-US", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      })
    : null;
  return (
    <div className="flex flex-col gap-8">
      <section
        className="flex flex-col gap-5 border-b border-line pb-8 pt-1 md:flex-row md:items-end md:justify-between"
        aria-labelledby="overview-title"
      >
        <div className="flex flex-col gap-4">
          <p className="control-eyebrow">Your market. In perspective.</p>
          <h1
            id="overview-title"
            className="control-statement text-4xl sm:text-5xl xl:text-6xl"
          >
            Less noise.
            <br />
            More <span className="text-gold">Control.</span>
          </h1>
          <p className="max-w-lg text-sm leading-7 text-fg-soft">
            Find smaller Solana markets. Understand what is trading.
            <br className="hidden sm:block" /> Put your next position in
            context.
          </p>
        </div>
        <div className="flex flex-col items-start gap-3 md:items-end">
          <Button asChild size="lg">
            <Link href="/discover">
              Explore markets
              <ArrowUpRight data-icon="inline-end" />
            </Link>
          </Button>
          <Button variant="ghost" onClick={startTour}>
            <Play data-icon="inline-start" />
            New here? Take the tour
          </Button>
        </div>
      </section>
      <div
        className="grid gap-3 md:grid-cols-3"
        aria-label="Your research workflow"
      >
        {[
          {
            step: "01",
            title: "Find your market",
            text: "A focused place to start your research.",
            href: "/discover",
            icon: Compass,
          },
          {
            step: "02",
            title: "Look beneath the price",
            text: "Inspect activity. Test a position size.",
            href: "/token",
            icon: ScanLine,
          },
          {
            step: "03",
            title: "Keep a closer watch",
            text: "Save a token. See what changes next.",
            href: "/watchlist",
            icon: Bookmark,
          },
        ].map((item) => (
          <Link
            key={item.step}
            href={item.href}
            className="group flex items-center gap-4 rounded-lg border border-line px-5 py-4 transition-colors hover:bg-panel"
          >
            <span className="font-mono text-xs text-fg-faint">{item.step}</span>
            <item.icon
              aria-hidden="true"
              className="size-5 shrink-0 text-fg-soft"
            />
            <div className="flex-1">
              <h2 className="text-sm font-medium">{item.title}</h2>
              <p className="mt-1 text-xs leading-5 text-fg-faint">
                {item.text}
              </p>
            </div>
            <ArrowUpRight
              aria-hidden="true"
              className="size-4 text-fg-faint group-hover:text-gold"
            />
          </Link>
        ))}
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_310px]">
        <OverviewMarket />
        <aside className="flex flex-col gap-4">
          <section className="control-card flex flex-col gap-4 p-5">
            <div className="flex items-center justify-between">
              <p className="control-eyebrow">Beyond the price</p>
              <span className="font-mono text-xs text-fg-faint">
                {captured ?? "Awaiting data"}
              </span>
            </div>
            <h2 className="text-xl font-medium leading-snug">
              Does a market
              <br />
              keep its momentum?
            </h2>
            <p className="text-sm leading-6 text-fg-soft">
              Follow what happens to new pools after launch, from reserves to
              real trading activity.
            </p>
            <div className="grid grid-cols-2 gap-3 border-y border-line py-4">
              <div>
                <p className="font-mono text-2xl">
                  {sevenDay?.pct != null ? `${sevenDay.pct}%` : "—"}
                </p>
                <p className="mt-1 text-xs leading-5 text-fg-faint">
                  Kept liquidity at 7d
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl">
                  {sevenDay?.activePct != null ? `${sevenDay.activePct}%` : "—"}
                </p>
                <p className="mt-1 text-xs leading-5 text-fg-faint">
                  Still traded at 7d
                </p>
              </div>
            </div>
            <p className="text-xs leading-5 text-fg-faint">
              {sevenDay?.sampleSize
                ? `${fmtNum(sevenDay.sampleSize)} sampled pools. Historical observations, not a forecast.`
                : "Percentages appear when mature observations are available."}
            </p>
            <Link
              href="/field-note"
              className="inline-flex min-h-10 items-center justify-between text-sm text-fg"
            >
              Read the field note
              <ArrowRight aria-hidden="true" className="size-4 text-gold" />
            </Link>
          </section>
          <div className="px-1">
            <p className="text-xs text-fg-faint">A word you don’t know?</p>
            <Term term="liquidity">Hover or tap an info label</Term>
          </div>
        </aside>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile
          label="Pools tracked"
          value={study ? fmtNum(study.meta.poolsTracked) : "—"}
          sub="Observed in the cohort study"
        />
        <StatTile
          label="Liquidity retained at 7d"
          value={sevenDay?.pct != null ? `${sevenDay.pct}%` : "—"}
          sub="Above the study reserve threshold"
        />
        <StatTile
          label="Trading at 7d"
          value={sevenDay?.activePct != null ? `${sevenDay.activePct}%` : "—"}
          sub="Above the study activity threshold"
        />
      </div>
      <section className="flex flex-col gap-5" aria-labelledby="radar-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="control-eyebrow">A closer look</p>
            <h2 id="radar-title" className="mt-2 text-2xl font-medium">
              Markets on the radar
            </h2>
            <p className="mt-2 text-sm text-fg-soft">
              Compare observed pools. Open a token to investigate.
            </p>
          </div>
          <Term term="longTail">What is a long-tail market?</Term>
        </div>
        <RadarTable />
      </section>
    </div>
  );
}
