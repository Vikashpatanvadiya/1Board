import Link from "next/link";
import { readSurvival } from "@/lib/analytics/survival";
import { Card } from "@/components/ui/Card";
import { ActivityComparison } from "@/components/modules/survival/ActivityComparison";
import { ShareFieldNote } from "@/components/modules/survival/ShareFieldNote";
import { BlinkShare } from "@/components/solana/BlinkShare";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const study = await readSurvival();
  const rate = study?.overall.rates.find((item) => item.label === "7d" && item.sampleSize > 0);
  const description = rate && rate.pct !== null && rate.activePct !== null
    ? `At seven days, ${rate.pct}% retained liquidity and ${rate.activePct}% still traded in a sample of ${rate.sampleSize} Solana pools. Captured ${study!.meta.capturedAt.slice(0, 10)}. Data by CoinGecko.`
    : "An evidence-led study of liquidity and trading activity in sampled Solana pools. Data by CoinGecko.";
  return { title: "Solana pool survival | Field Note", description, openGraph: { title: "A pool can keep liquidity and stop trading", description } };
}

export default async function FieldNotePage() {
  const study = await readSurvival();
  const rate = study?.overall.rates.find((item) => item.label === "7d" && item.sampleSize > 0)
    ?? study?.overall.rates.find((item) => item.sampleSize > 0);
  const captured = study?.meta.capturedAt;
  const snapshotAgeHours = captured ? (Date.now() - Date.parse(captured)) / 3_600_000 : Infinity;

  return (
    <article className="mx-auto max-w-3xl space-y-6 pb-16">
      <div className="space-y-3 border-b border-line pb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Solana field note · CoinGecko onchain data</p>
        <h1 className="text-3xl font-bold leading-tight tracking-tight md:text-5xl">
          A pool can keep its liquidity and still stop trading.
        </h1>
        <p className="text-base leading-7 text-fg-soft">
          This ongoing cohort study follows sampled Solana pools through age checkpoints. It asks two separate questions: is there still at least ${study?.meta.liquidityFloorUsd.toLocaleString() ?? "1,000"} in reserves, and did the pool trade at least ${study?.meta.activityFloorUsd.toLocaleString() ?? "100"} in the previous 24 hours?
        </p>
      </div>

      {snapshotAgeHours > 24 && study && (
        <p className="rounded-lg border border-gold/40 bg-gold-muted p-4 text-sm leading-6 text-gold">
          Archive snapshot: this data was captured more than 24 hours ago. The percentages describe that captured cohort and should not be read as a live market rate.
        </p>
      )}

      {!study || !rate || rate.pct === null || rate.activePct === null ? (
        <Card>
          <h2 className="text-lg font-semibold">Observation still accruing</h2>
          <p className="mt-2 text-sm leading-6 text-fg-soft">The collector has not recorded a mature checkpoint yet. No percentage is published until one exists.</p>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <p className="text-xs uppercase tracking-widest text-fg-faint">Liquidity retained at {rate.label}</p>
              <p className="mt-3 text-5xl font-bold tabular-nums text-gold">{rate.pct}%</p>
              <p className="mt-2 text-sm text-fg-soft">Reserves above ${study.meta.liquidityFloorUsd.toLocaleString()}</p>
            </Card>
            <Card>
              <p className="text-xs uppercase tracking-widest text-fg-faint">Still trading at {rate.label}</p>
              <p className="mt-3 text-5xl font-bold tabular-nums text-positive">{rate.activePct}%</p>
              <p className="mt-2 text-sm text-fg-soft">24h volume above ${study.meta.activityFloorUsd.toLocaleString()}</p>
            </Card>
          </div>
          <Card>
            <h2 className="text-lg font-semibold">What the comparison says</h2>
            <p className="mt-3 text-sm leading-7 text-fg-soft">
              In the {rate.sampleSize.toLocaleString()} sampled pools observed after {rate.label} and within the checkpoint window, {rate.pct}% met the reserve threshold and {rate.activePct}% met the trading threshold. These are separate rates over the same observed sample. They do not show how many individual pools satisfied both conditions.
            </p>
            <p className="mt-3 text-sm leading-7 text-fg-soft">
              A liquidity figure alone therefore does not establish ongoing demand. Open a pool to inspect its reserve and trading history before drawing a conclusion.
            </p>
          </Card>
          <Card>
            <h2 className="mb-4 text-lg font-semibold">By launchpad</h2>
            <ActivityComparison rows={study.rows} floor={study.meta.liquidityFloorUsd} volumeFloor={study.meta.activityFloorUsd} />
          </Card>
          <ShareFieldNote text={`At ${rate.label}, ${rate.pct}% of ${rate.sampleSize} sampled Solana pools retained at least $${study.meta.liquidityFloorUsd} in reserves, while ${rate.activePct}% traded at least $${study.meta.activityFloorUsd} in the previous 24 hours. Captured ${study.meta.capturedAt}. Data by CoinGecko. This is a sample, not a census.`} />
          <Card>
            <h2 className="text-lg font-semibold">Evidence and limits</h2>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-fg-faint">Observed pools</dt><dd className="font-mono text-fg">{rate.sampleSize.toLocaleString()}</dd></div>
              <div><dt className="text-fg-faint">Pools in registry</dt><dd className="font-mono text-fg">{study.meta.poolsTracked.toLocaleString()}</dd></div>
              <div><dt className="text-fg-faint">Capture runs</dt><dd className="font-mono text-fg">{study.meta.captureRuns}</dd></div>
              <div><dt className="text-fg-faint">Snapshot captured</dt><dd className="font-mono text-fg">{captured ? new Date(captured).toLocaleString("en-US", { timeZone: "UTC", timeZoneName: "short" }) : "Unknown"}</dd></div>
            </dl>
            <p className="mt-4 text-sm leading-6 text-fg-soft">{study.meta.samplingNote}</p>
            <p className="mt-3 text-xs text-fg-faint">The earliest observation after the checkpoint is selected within a 25% age window. This is a sampled cohort, not a census or a prediction. Data by CoinGecko.</p>
          </Card>
        </>
      )}
      <BlinkShare />
      <div className="flex flex-wrap gap-4 text-sm font-semibold text-gold">
        <a href={`/api/survival/evidence?checkpoint=${rate?.label ?? "7d"}`} className="hover:underline">Download underlying observations →</a>
        <Link href="/survival" className="hover:underline">Explore the cohorts →</Link>
        <Link href="/token" className="hover:underline">Inspect a token →</Link>
      </div>
    </article>
  );
}
