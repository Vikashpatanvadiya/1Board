import { liveRefresh } from "@/lib/server/live-refresh";
import { withHistoryLock } from "@/lib/server/history-lock";
import { computeProofHash } from "@/lib/onchain/memo-proof";
/**
 * Narrative rotation tracker.
 *
 * Measures which Solana sectors are gaining or losing share of the tracked
 * universe's market cap, and writes a short note describing the move.
 *
 * ## Method
 *
 * One `/coins/markets` call returns every curated coin with price-change figures
 * at 1h / 24h / 7d / 14d / 30d. Past market cap is reconstructed per coin as
 * `mcap_now / (1 + pct/100)`, which assumes circulating supply has not moved
 * over the window. That holds well over days for established tokens; it is an
 * approximation, and the UI labels it as one. The 24h point uses CoinGecko's own
 * `market_cap_change_percentage_24h` instead, which needs no assumption.
 *
 * Sector shares are shares *of the curated universe*, not of all of Solana — see
 * lib/sector-mapping.ts for what is in and what is deliberately out.
 *
 * Data source: CoinGecko API — https://www.coingecko.com/en/api
 */
import { getMarketsByIds } from "@/lib/coingecko/endpoints";
import type { CgMarket } from "@/lib/coingecko/types";
import {
  ALL_TRACKED_COINS,
  COIN_SECTOR,
  SECTORS,
  type Sector,
} from "@/lib/sector-mapping";
import { readSnapshot, writeSnapshot } from "@/lib/store";
import type {
  NarrativesPayload,
  NarrativesWeeklySummary,
  NarrativesHistoryPayload,
  SectorToken,
  SectorWeek,
  SectorWow,
} from "@/lib/types";
import { generateNote } from "@/lib/llm/note-generator";


/** Lookback windows, newest last. */
const WINDOWS: { label: string; days: number; field: keyof CgMarket }[] = [
  { label: "30d ago", days: 30, field: "price_change_percentage_30d_in_currency" },
  { label: "14d ago", days: 14, field: "price_change_percentage_14d_in_currency" },
  { label: "7d ago", days: 7, field: "price_change_percentage_7d_in_currency" },
  { label: "24h ago", days: 1, field: "market_cap_change_percentage_24h" },
];

function pct(market: CgMarket, field: keyof CgMarket): number | null {
  const v = market[field];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Market cap `field` ago, or null when the change figure is missing. */
function mcapBefore(market: CgMarket, field: keyof CgMarket): number | null {
  const now = market.market_cap;
  const change = pct(market, field);
  if (!now || change === null) return null;
  const factor = 1 + change / 100;
  if (factor <= 0) return null;
  return now / factor;
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

interface SectorAgg {
  sector: Sector;
  coins: CgMarket[];
  marketCap: number;
  volume: number;
}

function aggregate(markets: CgMarket[]): SectorAgg[] {
  const bySector = new Map<Sector, CgMarket[]>();
  for (const s of SECTORS) bySector.set(s, []);

  for (const m of markets) {
    const sector = COIN_SECTOR[m.id];
    if (!sector) continue;
    bySector.get(sector)!.push(m);
  }

  return SECTORS.map((sector) => {
    const coins = bySector.get(sector)!;
    return {
      sector,
      coins,
      marketCap: coins.reduce((a, c) => a + (c.market_cap ?? 0), 0),
      volume: coins.reduce((a, c) => a + (c.total_volume ?? 0), 0),
    };
  });
}

/** Market-cap-weighted average of a per-coin percentage. */
function weightedChange(coins: CgMarket[], field: keyof CgMarket): number {
  let weight = 0;
  let acc = 0;
  for (const c of coins) {
    const p = pct(c, field);
    const w = c.market_cap ?? 0;
    if (p === null || w <= 0) continue;
    acc += p * w;
    weight += w;
  }
  return weight > 0 ? round1(acc / weight) : 0;
}

function shareSeries(aggs: SectorAgg[]): SectorWeek[] {
  const points: SectorWeek[] = [];

  for (const w of WINDOWS) {
    const caps = aggs.map((a) => ({
      sector: a.sector,
      cap: a.coins.reduce((sum, c) => sum + (mcapBefore(c, w.field) ?? 0), 0),
    }));
    const total = caps.reduce((a, c) => a + c.cap, 0);
    if (total <= 0) continue;
    const point: SectorWeek = { week: w.label };
    for (const { sector, cap } of caps) {
      point[sector] = round1((cap / total) * 100);
    }
    points.push(point);
  }

  const totalNow = aggs.reduce((a, s) => a + s.marketCap, 0);
  if (totalNow > 0) {
    const now: SectorWeek = { week: "now" };
    for (const a of aggs) now[a.sector] = round1((a.marketCap / totalNow) * 100);
    points.push(now);
  }

  return points;
}

// ── history, for figures that genuinely need two points in time ──

interface HistoryEntry {
  at: string;
  volumeBySector: Record<string, number>;
}

interface History {
  version: 1;
  entries: HistoryEntry[];
}

async function loadHistory(): Promise<History> {
  const h = await readSnapshot<History>("narrative-history");
  return h && h.version === 1 ? h : { version: 1, entries: [] };
}

/** The most recent entry at least `hours` old. */
function entryBefore(history: History, hours: number): HistoryEntry | null {
  const cutoff = Date.now() - hours * 3_600_000;
  const older = history.entries.filter((e) => Date.parse(e.at) <= cutoff);
  return older.length ? older[older.length - 1] : null;
}

/** ISO week string "YYYY-WNN", e.g. "2024-W45". */
function isoWeek(date: Date = new Date()): string {
  // ISO week: week containing Thursday of that year.
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((d.valueOf() - yearStart.valueOf()) / 86_400_000 + 1) / 7
  );
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

/**
 * Rotation score: Σ|Δshare| across all sectors, expressed as a 0–1 fraction.
 * Multiply by 100 for display. Values > 0.03 (3pp total movement) are "moderate".
 */
function computeRotationScore(wow: SectorWow[]): number {
  const withData = wow.filter((w) => w.shareChange7dPp !== null);
  if (withData.length === 0) return 0;
  const sumAbsDelta = withData.reduce(
    (acc, w) => acc + Math.abs(w.shareChange7dPp ?? 0),
    0
  );
  // sumAbsDelta is in percentage-point units (0-100); divide by 100 and by 2
  // (each gain is offset by a loss) to get a normalised 0-1 fraction.
  return Math.round((sumAbsDelta / 200) * 10_000) / 10_000;
}

// ── weekly proof-of-work history ──

interface ProofHistory {
  version: 1;
  weeks: NarrativesWeeklySummary[];
}

async function loadProofHistory(): Promise<ProofHistory> {
  const h = await readSnapshot<ProofHistory>("narrative-proof-history");
  return h && h.version === 1 ? h : { version: 1, weeks: [] };
}

async function appendProofHistory(summary: NarrativesWeeklySummary): Promise<void> {
  const h = await loadProofHistory();
  // Replace existing entry for this week, or append.
  const idx = h.weeks.findIndex((w) => w.week === summary.week);
  if (idx >= 0) h.weeks[idx] = summary;
  else h.weeks.push(summary);
  // Keep 52 weeks max.
  h.weeks = h.weeks.slice(-52);
  await writeSnapshot("narrative-proof-history", h);
}

export async function readNarrativesHistory(): Promise<NarrativesHistoryPayload> {
  const h = await loadProofHistory();
  return { weeks: h.weeks.slice().reverse() }; // newest first
}

async function computeNarrativesInternal(): Promise<NarrativesPayload> {
  const markets = await getMarketsByIds(ALL_TRACKED_COINS);

  const returned = new Set(markets.map((m) => m.id));
  const unmatchedIds = ALL_TRACKED_COINS.filter((id) => !returned.has(id));

  const sol = markets.find((m) => m.id === "solana");

  const aggs = aggregate(markets);
  const universeMarketCap = aggs.reduce((a, s) => a + s.marketCap, 0);
  const weeks = shareSeries(aggs);

  // 7d-ago shares, to express rotation in percentage points.
  const caps7d = new Map<Sector, number>();
  for (const a of aggs) {
    caps7d.set(
      a.sector,
      a.coins.reduce(
        (sum, c) =>
          sum + (mcapBefore(c, "price_change_percentage_7d_in_currency") ?? 0),
        0
      )
    );
  }
  const total7d = Array.from(caps7d.values()).reduce((a, b) => a + b, 0);

  const history = await loadHistory();
  const dayAgo = entryBefore(history, 20);

  const wow: SectorWow[] = aggs.map((a) => {
    const shareNow =
      universeMarketCap > 0 ? (a.marketCap / universeMarketCap) * 100 : 0;
    const share7d =
      total7d > 0 ? ((caps7d.get(a.sector) ?? 0) / total7d) * 100 : null;

    const prevVolume = dayAgo?.volumeBySector[a.sector];
    const volumeChangePct =
      prevVolume && prevVolume > 0
        ? round1(((a.volume - prevVolume) / prevVolume) * 100)
        : null;

    return {
      sector: a.sector,
      marketCap: Math.round(a.marketCap),
      change7dPct: weightedChange(
        a.coins,
        "price_change_percentage_7d_in_currency"
      ),
      volume: Math.round(a.volume),
      volumeChangePct,
      dominancePct: round1(shareNow),
      shareChange7dPp: share7d === null ? null : round2(shareNow - share7d),
      coinCount: a.coins.length,
    };
  });

  wow.sort((a, b) => b.marketCap - a.marketCap);

  // ── Rotation metrics ──
  const rotationScore = computeRotationScore(wow);

  const rotating = wow
    .filter((w) => w.shareChange7dPp !== null)
    .sort((a, b) => (b.shareChange7dPp ?? 0) - (a.shareChange7dPp ?? 0));
  const dominantSector =
    rotating[0] && (rotating[0].shareChange7dPp ?? 0) > 0
      ? rotating[0].sector
      : wow[0]?.sector ?? null;

  const tokensBySector: Record<string, SectorToken[]> = {};
  for (const a of aggs) {
    tokensBySector[a.sector] = a.coins
      .slice()
      .sort((x, y) => (y.market_cap ?? 0) - (x.market_cap ?? 0))
      .slice(0, 10)
      .map<SectorToken>((c) => ({
        id: c.id,
        name: c.name,
        symbol: c.symbol.toUpperCase(),
        marketCap: Math.round(c.market_cap ?? 0),
        price: c.current_price ?? 0,
        change7dPct: round1(pct(c, "price_change_percentage_7d_in_currency") ?? 0),
        change24hPct: round1(
          pct(c, "price_change_percentage_24h_in_currency") ?? 0
        ),
        // Real 7d hourly sparkline, downsampled for the inline chart.
        spark: downsample(c.sparkline_in_7d?.price ?? [], 28),
      }));
  }

  // ── LLM-generated (or template fallback) note ──
  const week = isoWeek();
  const note = await generateNote({
    week,
    sectors: wow,
    dominantSector,
    rotationScore,
    universeMarketCap,
  });

  // Analytical reads never submit transactions or spend fees.
  const memoTxid: string | null = null;

  // Record this run so volume-change and a longer share history can be computed.
  history.entries.push({
    at: new Date().toISOString(),
    volumeBySector: Object.fromEntries(aggs.map((a) => [a.sector, a.volume])),
  });
  // 90 entries is plenty at a daily cadence.
  history.entries = history.entries.slice(-90);
  await writeSnapshot("narrative-history", history);

  // ── Persist proof-history entry ──
  const capturedAt = new Date().toISOString();
  const summary: NarrativesWeeklySummary = {
    expectedProofHash: await computeProofHash(note, wow),
    week,
    capturedAt,
    dominantSector,
    rotationScore,
    sectors: wow.map((w) => ({
      sector: w.sector,
      capUsd: w.marketCap,
      share: w.dominancePct,
      deltaSharePp: w.shareChange7dPp,
      deltaCapPct: w.change7dPct,
    })),
    memoTxid,
  };
  await appendProofHistory(summary);

  return {
    meta: {
      capturedAt,
      universeMarketCap: Math.round(universeMarketCap),
      solPrice: sol?.current_price ?? null,
      solChange24hPct:
        sol?.price_change_percentage_24h_in_currency ??
        sol?.price_change_percentage_24h ??
        null,
      coinsTracked: markets.filter((m) => COIN_SECTOR[m.id]).length,
      unmatchedIds,
      methodology:
        "Sector share is each sector's market cap as a share of a curated " +
        "Solana-native universe (stablecoins, tokenised funds, and bridged or " +
        "multi-chain majors excluded). Past market caps are reconstructed from " +
        "price change over each window, which assumes circulating supply was " +
        "unchanged; the 24h point uses CoinGecko's own market-cap change instead.",
    },
    weeks,
    wow,
    tokensBySector,
    note,
    dominantSector,
    rotationScore,
    memoTxid,
  };
}

function downsample(values: number[], target: number): number[] {
  if (values.length <= target) return values.map((v) => round2(v));
  const step = values.length / target;
  const out: number[] = [];
  for (let i = 0; i < target; i++) out.push(round2(values[Math.floor(i * step)]));
  return out;
}

export async function runNarrativesCollector(): Promise<{
  sectors: number;
  coinsTracked: number;
  unmatched: number;
  rotationScore: number;
  dominantSector: string | null;
  memoTxid: string | null;
}> {
  const payload = await computeNarratives();
  await writeSnapshot("narratives", payload);
  return {
    sectors: payload.wow.length,
    coinsTracked: payload.meta.coinsTracked,
    unmatched: payload.meta.unmatchedIds.length,
    rotationScore: payload.rotationScore,
    dominantSector: payload.dominantSector,
    memoTxid: payload.memoTxid,
  };
}

export async function readNarratives(): Promise<NarrativesPayload | null> {
  return readSnapshot<NarrativesPayload>("narratives");
}

export async function computeNarratives() { return liveRefresh("compute:narratives", () => withHistoryLock("narratives", computeNarrativesInternal)); }
