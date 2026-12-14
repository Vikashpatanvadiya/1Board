/**
 * Collector entry point — run on a schedule to accumulate real data.
 *
 *   npm run collect            # every collector
 *   npm run collect survival   # just one
 *
 * The survival module is longitudinal: it can only report 7d and 30d survival
 * for pools it was already watching 7 and 30 days ago. Start this early and let
 * it run; the snapshots under data/snapshots/ are the accumulated record and are
 * safe to commit so a fresh clone shows real curves.
 *
 * Data source: CoinGecko API — https://www.coingecko.com/en/api
 */
import { runSurvivalCollector } from "../lib/analytics/survival";
import { runNarrativesCollector } from "../lib/analytics/narratives";
import { runTreasuryCollector } from "../lib/analytics/treasury";
import { runRecapCollector } from "../lib/analytics/recap";
import { getUsage, hasApiKey } from "../lib/coingecko/client";

type Job = { name: string; run: () => Promise<unknown> };

const JOBS: Job[] = [
  { name: "survival", run: () => runSurvivalCollector() },
  { name: "narratives", run: () => runNarrativesCollector() },
  { name: "treasury", run: () => runTreasuryCollector() },
  { name: "recap", run: () => runRecapCollector() },
];

async function main() {
  if (!hasApiKey()) {
    console.error(
      "COINGECKO_API_KEY is not set.\n" +
        "  cp .env.example .env.local   then add your key, then re-run.\n" +
        "  Get a free Demo key at https://www.coingecko.com/en/developers/dashboard"
    );
    process.exit(1);
  }

  const requested = process.argv.slice(2);
  const jobs = requested.length
    ? JOBS.filter((j) => requested.includes(j.name))
    : JOBS;

  if (jobs.length === 0) {
    console.error(
      `Unknown job. Available: ${JOBS.map((j) => j.name).join(", ")}`
    );
    process.exit(1);
  }

  const before = await getUsage();
  let failures = 0;

  for (const job of jobs) {
    const started = Date.now();
    try {
      const result = await job.run();
      const secs = ((Date.now() - started) / 1000).toFixed(1);
      console.log(`✓ ${job.name} (${secs}s)`, JSON.stringify(result));
    } catch (err) {
      failures++;
      console.error(
        `✗ ${job.name}:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  const after = await getUsage();
  console.log(
    `\nAPI calls this run: ${after.calls - before.calls}` +
      ` | month to date: ${after.calls}/${after.limit}` +
      ` | cache hits: ${after.cacheHits}`
  );

  if (failures > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
