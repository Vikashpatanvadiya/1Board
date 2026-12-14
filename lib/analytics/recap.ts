/**
 * Daily market recap generator.
 *
 * Produces a dated recap of the Solana market plus a 60-second video script and
 * an X thread built from it. The tool is the deliverable: it runs once a day and
 * the output is ready to record or post.
 *
 * ## On the writing
 *
 * The script and thread are generated deterministically from the day's figures —
 * no model call, so the same data always yields the same copy and nothing is
 * invented. In particular the copy never asserts *why* something moved, only
 * what moved and by how much. Attributing a price move to a partnership or a
 * narrative would be fabrication, which is what this kind of automated report
 * usually gets wrong.
 *
 * Data source: CoinGecko API — https://www.coingecko.com/en/api
 */
import { getGlobal, getMarketsByIds } from "@/lib/coingecko/endpoints";
import type { CgMarket } from "@/lib/coingecko/types";
import { loadRegistry } from "@/lib/analytics/survival";
import { ALL_TRACKED_COINS, COIN_SECTOR } from "@/lib/sector-mapping";
import { readSnapshot, writeSnapshot } from "@/lib/store";
import type {
  NewPool,
  Recap,
  RecapIndex,
  RecapToken,
  ScriptSegment,
} from "@/lib/types";

const MOVER_COUNT = 5;
/** Ignore sub-$1m tokens as "movers" — percentage swings there are noise. */
const MOVER_MIN_MARKET_CAP = 1_000_000;

export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function fmtUsd(n: number): string {
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}

function fmtPrice(n: number): string {
  if (n >= 1) return `$${n.toFixed(2)}`;
  if (n >= 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toExponential(2)}`;
}

function signed(n: number): string {
  return `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
}

function change24hOf(m: CgMarket): number {
  return (
    m.price_change_percentage_24h_in_currency ??
    m.price_change_percentage_24h ??
    0
  );
}

function toRecapToken(m: CgMarket): RecapToken {
  return {
    id: m.id,
    name: m.name,
    symbol: m.symbol.toUpperCase(),
    change24h: change24hOf(m),
    price: m.current_price ?? 0,
    marketCap: m.market_cap ?? 0,
  };
}

/** Newest pools from the cohort registry — already collected, so free. */
async function recentPools(limit: number): Promise<NewPool[]> {
  const registry = await loadRegistry();
  return Object.values(registry.pools)
    .map((p) => {
      const last = p.observations[p.observations.length - 1];
      return {
        name: p.name,
        address: p.address,
        launchpad: p.dex,
        liquidity: Math.round(last?.reserveUsd ?? p.initialReserveUsd),
        volume24hUsd: Math.round(last?.volume24hUsd ?? 0),
        createdAt: p.createdAt,
      };
    })
    .sort((a, b) => b.liquidity - a.liquidity)
    .slice(0, limit);
}

type RecapBase = Omit<Recap, "videoScript" | "xThread" | "generator">;

function buildScript(r: RecapBase): ScriptSegment[] {
  const top = r.gainers[0];
  const bottom = r.losers[0];
  const pool = r.newPools[0];

  return [
    {
      time: "00:00-00:08",
      label: "Hook",
      text:
        `SOL is at ${fmtPrice(r.solPrice)}, ${signed(r.solChange24h)} on the day. ` +
        `Here is the Solana market in sixty seconds.`,
    },
    {
      time: "00:08-00:20",
      label: "Market",
      text:
        `Total crypto market cap is ${fmtUsd(r.globalMarketCap)}, ` +
        `${signed(r.globalMarketCapChange24h)} over 24 hours. ` +
        `Solana is ${r.solDominancePct.toFixed(2)} percent of it, ` +
        `with a market cap of ${fmtUsd(r.solMarketCap)}.`,
    },
    {
      time: "00:20-00:35",
      label: "Movers",
      text:
        top && bottom
          ? `Biggest gainer in the tracked Solana universe: ${top.name} at ` +
            `${signed(top.change24h)}, now ${fmtPrice(top.price)}. ` +
            `Biggest decliner: ${bottom.name} at ${signed(bottom.change24h)}.`
          : `No tokens in the tracked universe cleared the market-cap floor for ` +
            `mover status today.`,
    },
    {
      time: "00:35-00:50",
      label: "New launches",
      text: pool
        ? `On the launchpads, ${r.newPools.length} freshly created pools in the ` +
          `current sample. Deepest is ${pool.name} on ${pool.launchpad} with ` +
          `${fmtUsd(pool.liquidity)} of liquidity.`
        : `No new pools in the current sampling window.`,
    },
    {
      time: "00:50-01:00",
      label: "Close",
      text:
        `That is the Solana daily for ${r.date}. ` +
        `All figures from the CoinGecko API — survival curves, sector rotation ` +
        `and treasury cost basis are on the dashboard.`,
    },
  ];
}

function buildThread(r: RecapBase): string[] {
  const thread: string[] = [];

  thread.push(
    `Solana daily — ${r.date}\n\n` +
      `SOL ${fmtPrice(r.solPrice)} (${signed(r.solChange24h)})\n` +
      `Total market cap ${fmtUsd(r.globalMarketCap)} (${signed(
        r.globalMarketCapChange24h
      )})\n` +
      `SOL dominance ${r.solDominancePct.toFixed(2)}%\n\n` +
      `Breakdown below.`
  );

  if (r.gainers.length) {
    thread.push(
      `Gainers (24h, tracked Solana universe):\n\n` +
        r.gainers
          .map((t) => `$${t.symbol} ${signed(t.change24h)} — ${fmtPrice(t.price)}`)
          .join("\n")
    );
  }

  if (r.losers.length) {
    thread.push(
      `Decliners (24h):\n\n` +
        r.losers
          .map((t) => `$${t.symbol} ${signed(t.change24h)} — ${fmtPrice(t.price)}`)
          .join("\n")
    );
  }

  if (r.newPools.length) {
    thread.push(
      `New pools in the current sample:\n\n` +
        r.newPools
          .slice(0, 4)
          .map((p) => `${p.name} — ${fmtUsd(p.liquidity)} liq (${p.launchpad})`)
          .join("\n") +
        `\n\nMost new pools lose their liquidity within hours. The dashboard ` +
        `tracks which ones do not.`
    );
  }

  thread.push(
    `Tracked Solana universe: ${fmtUsd(r.trackedUniverseMarketCap)}.\n\n` +
      `Every number here comes from the CoinGecko API, generated from the day's ` +
      `data with no hand-written commentary.\n\n` +
      `Data: @coingecko_api`
  );

  return thread;
}

export async function computeRecap(date = todayUtc()): Promise<Recap> {
  const [global, markets] = await Promise.all([
    getGlobal(),
    getMarketsByIds(ALL_TRACKED_COINS),
  ]);

  const sol = markets.find((m) => m.id === "solana");
  const universe = markets.filter((m) => COIN_SECTOR[m.id]);
  const trackedUniverseMarketCap = universe.reduce(
    (a, m) => a + (m.market_cap ?? 0),
    0
  );

  const sorted = universe
    .filter((m) => (m.market_cap ?? 0) >= MOVER_MIN_MARKET_CAP)
    .slice()
    .sort((a, b) => change24hOf(b) - change24hOf(a));

  const gainers = sorted
    .slice(0, MOVER_COUNT)
    .map(toRecapToken)
    .filter((t) => t.change24h > 0);
  const losers = sorted
    .slice(-MOVER_COUNT)
    .reverse()
    .map(toRecapToken)
    .filter((t) => t.change24h < 0);

  const newPools = await recentPools(6);

  const base: RecapBase = {
    date,
    capturedAt: new Date().toISOString(),
    solPrice: sol?.current_price ?? 0,
    solChange24h: sol ? change24hOf(sol) : 0,
    solMarketCap: sol?.market_cap ?? 0,
    globalMarketCap: global.data.total_market_cap.usd ?? 0,
    globalMarketCapChange24h: global.data.market_cap_change_percentage_24h_usd ?? 0,
    solDominancePct: global.data.market_cap_percentage.sol ?? 0,
    trackedUniverseMarketCap,
    gainers,
    losers,
    newPools,
  };

  return {
    ...base,
    videoScript: buildScript(base),
    xThread: buildThread(base),
    generator:
      "Generated deterministically from the day's CoinGecko figures — same data " +
      "in, same copy out. No model call, and no claims about causation.",
  };
}

function recapKey(date: string) {
  return `recap-${date}`;
}

export async function runRecapCollector(date = todayUtc()): Promise<{
  date: string;
  gainers: number;
  losers: number;
  newPools: number;
}> {
  const recap = await computeRecap(date);
  await writeSnapshot(recapKey(date), recap);

  const index =
    (await readSnapshot<RecapIndex>("recap-index")) ?? { dates: [], updatedAt: "" };
  if (!index.dates.includes(date)) index.dates.push(date);
  index.dates.sort();
  index.updatedAt = new Date().toISOString();
  await writeSnapshot("recap-index", index);

  return {
    date,
    gainers: recap.gainers.length,
    losers: recap.losers.length,
    newPools: recap.newPools.length,
  };
}

export async function readRecap(date: string): Promise<Recap | null> {
  return readSnapshot<Recap>(recapKey(date));
}

export async function readRecapIndex(): Promise<RecapIndex> {
  return (
    (await readSnapshot<RecapIndex>("recap-index")) ?? {
      dates: [],
      updatedAt: new Date().toISOString(),
    }
  );
}
