"use client";
import { Term } from "@/components/onboarding/Term";
import { glossaryForLabel } from "@/lib/glossary";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import type Coingecko from "@coingecko/coingecko-typescript";
import { fmtCompact, fmtPrice, fmtPct } from "@/lib/format";
import type { parseDiscoveryFilters } from "@/lib/discovery-filters";

type Filters = ReturnType<typeof parseDiscoveryFilters>;
type Result = {
  coins: Coingecko.Coins.MarketGetResponse;
  dataAsOf?: string;
  note: string;
  filters: Filters;
};
const PRESETS = [
  {
    name: "Start here",
    detail: "Smaller assets with at least $100k traded daily.",
    cap: 100_000_000,
    minCap: 1_000_000,
    volume: 100_000,
    momentum: "any",
  },
  {
    name: "Active markets",
    detail: "At least $1m in reported daily turnover.",
    cap: 500_000_000,
    minCap: 5_000_000,
    volume: 1_000_000,
    momentum: "any",
  },
  {
    name: "Gaining today",
    detail: "Smaller assets with a positive 24h change.",
    cap: 100_000_000,
    minCap: 1_000_000,
    volume: 250_000,
    momentum: "rising",
  },
];
const INITIAL: Filters = { ...PRESETS[0], page: 1, sort: "volume_desc" };
async function request(filters: Filters): Promise<Result> {
  const params = new URLSearchParams(
    Object.entries(filters)
      .filter(([key]) => !["name", "detail"].includes(key))
      .map(([key, value]) => [key, String(value)]),
  );
  const response = await fetch(`/api/discover?${params}`);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "Discovery could not load.");
  return body;
}
export default function DiscoverPage() {
  const [filters, setFilters] = useState(INITIAL);
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let active = true;
    request(INITIAL)
      .then((value) => {
        if (active) setData(value);
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function run(applied = { ...filters, page: 1 }) {
    setBusy(true);
    setError("");
    try {
      setData(await request(applied));
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Discovery failed.",
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!data || busy) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine)
        void run(data.filters);
    }, 120_000);
    return () => clearInterval(timer);
  }, [data, busy]);
  const change = (patch: Partial<Filters>) =>
    setFilters((value) => ({ ...value, ...patch }));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-gold">
            01 / Find your market
          </p>
          <h1 className="mt-2 text-3xl font-bold">Discover your next market</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-fg-soft">
            Choose a starting point. Compare smaller Solana tokens, then open
            one to look beneath its price.
          </p>
        </div>
        <Link
          href="/token"
          className="rounded-lg border border-line px-4 py-3 text-sm text-fg-soft hover:border-gold"
        >
          Open terminal ↗
        </Link>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {PRESETS.map((preset) => (
          <button
            key={preset.name}
            disabled={busy}
            onClick={() => {
              const next = { ...INITIAL, ...preset };
              setFilters(next);
              void run(next);
            }}
            className="rounded-xl border border-line bg-panel p-4 text-left transition-colors hover:border-gold disabled:opacity-50"
          >
            <span className="block text-sm font-semibold text-gold">
              {preset.name} →
            </span>
            <span className="mt-2 block text-xs leading-5 text-fg-soft">
              {preset.detail}
            </span>
          </button>
        ))}
      </div>
      <Card>
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Build your screen</h2>
          <span className="text-xs text-fg-faint">
            Solana ecosystem · listed coins · USD · results check every 2 min
          </span>
        </div>
        <form
          aria-busy={busy}
          onSubmit={(event) => {
            event.preventDefault();
            void run();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                key: "minCap" as const,
                label: "Minimum market cap",
                help: "Lower bound on reported coin value.",
              },
              {
                key: "cap" as const,
                label: "Maximum market cap",
                help: "Keep the screen focused on your market size.",
              },
              {
                key: "volume" as const,
                label: "Minimum daily trading volume",
                help: "Reported 24h trading across all venues.",
              },
            ].map((field) => (
              <label key={field.key} className="text-sm text-fg-soft">
                {field.label} · USD
                <input
                  required
                  min="0"
                  type="number"
                  value={filters[field.key]}
                  onChange={(event) =>
                    change({ [field.key]: Number(event.target.value) })
                  }
                  className="mt-2 block w-full rounded-lg border border-line bg-raised p-3 font-mono text-fg"
                />
                <span className="mt-1 block text-xs leading-5 text-fg-faint">
                  {field.help}
                </span>
              </label>
            ))}
            <label className="text-sm text-fg-soft">
              24h price direction
              <select
                value={filters.momentum}
                onChange={(event) => change({ momentum: event.target.value })}
                className="mt-2 block w-full rounded-lg border border-line bg-raised p-3 text-fg"
              >
                <option value="any">Any direction</option>
                <option value="rising">Gaining or flat today</option>
                <option value="falling">Falling or flat today</option>
              </select>
            </label>
            <label className="text-sm text-fg-soft">
              Sort results
              <select
                value={filters.sort}
                onChange={(event) => change({ sort: event.target.value })}
                className="mt-2 block w-full rounded-lg border border-line bg-raised p-3 text-fg"
              >
                <option value="volume_desc">Most actively traded</option>
                <option value="market_cap_desc">
                  Largest market cap first
                </option>
                <option value="market_cap_asc">
                  Smallest market cap first
                </option>
                <option value="price_change_percentage_24h_desc">
                  Largest 24h gain first
                </option>
              </select>
            </label>
            <div className="flex items-end">
              <button
                disabled={busy}
                className="w-full rounded-lg bg-gold p-3 text-sm font-semibold text-black disabled:opacity-50"
              >
                {busy ? "Screening CoinGecko…" : "Apply filters →"}
              </button>
            </div>
          </div>
        </form>
      </Card>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-gold/40 p-4 text-sm text-gold"
        >
          {error}{" "}
          {data
            ? "Previous results remain below with their applied filters."
            : "Try another screen or check API access."}
        </p>
      )}
      {!data && busy && (
        <div
          className="h-64 animate-pulse rounded-xl border border-line bg-panel"
          aria-label="Loading discovery results"
        />
      )}
      {data && (
        <Card>
          <h2 className="text-lg font-semibold">
            Screen results{" "}
            <span className="ml-2 text-sm font-normal text-fg-faint">
              {data.coins.length} on this page
            </span>
          </h2>
          <p className="mt-2 text-xs leading-5 text-fg-faint">
            Applied: {fmtCompact(data.filters.minCap)}–
            {fmtCompact(data.filters.cap)} market cap · daily volume ≥{" "}
            {fmtCompact(data.filters.volume)} · {data.filters.momentum}{" "}
            direction · page {data.filters.page}.{" "}
            {data.dataAsOf
              ? `Source checked ${new Date(data.dataAsOf).toLocaleString()}.`
              : ""}
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="border-b border-line text-xs text-fg-faint">
                <tr>
                  {[
                    "Asset",
                    "Price",
                    "Market cap",
                    "24h volume",
                    "24h change",
                    "Research",
                  ].map((label) => (
                    <th key={label} className="px-3 py-3 font-medium">
                      {glossaryForLabel(label) ? (
                        <Term term={glossaryForLabel(label)!}>{label}</Term>
                      ) : (
                        label
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.coins.map((coin) => (
                  <tr
                    key={coin.id}
                    className="border-b border-line/50 hover:bg-raised/50"
                  >
                    <td className="px-3 py-4">
                      <Link
                        href={`/coins/${coin.id}`}
                        className="font-semibold hover:text-gold"
                      >
                        {coin.name}
                        <span className="ml-2 font-mono text-xs uppercase text-fg-faint">
                          {coin.symbol}
                        </span>
                      </Link>
                    </td>
                    <td className="px-3 font-mono">
                      {coin.current_price != null
                        ? fmtPrice(coin.current_price)
                        : "—"}
                    </td>
                    <td className="px-3 font-mono">
                      {coin.market_cap != null
                        ? fmtCompact(coin.market_cap)
                        : "—"}
                    </td>
                    <td className="px-3 font-mono">
                      {coin.total_volume != null
                        ? fmtCompact(coin.total_volume)
                        : "—"}
                    </td>
                    <td
                      className={`px-3 font-mono ${(coin.price_change_percentage_24h ?? 0) < 0 ? "text-negative" : "text-positive"}`}
                    >
                      {coin.price_change_percentage_24h != null
                        ? fmtPct(coin.price_change_percentage_24h)
                        : "—"}
                    </td>
                    <td className="px-3">
                      <Link
                        href={`/coins/${coin.id}`}
                        className="text-xs text-gold"
                      >
                        View details →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!data.coins.length && (
            <div className="py-10 text-center">
              <h3 className="font-semibold">No coins match this screen</h3>
              <p className="mt-2 text-sm text-fg-soft">
                Lower the trading-volume minimum or widen your market-cap range.
              </p>
            </div>
          )}
          <div className="mt-4 flex justify-between">
            <button
              disabled={busy || data.filters.page <= 1}
              onClick={() =>
                run({ ...data.filters, page: data.filters.page - 1 })
              }
              className="min-h-10 text-sm text-gold disabled:opacity-40"
            >
              ← Previous
            </button>
            <button
              disabled={
                busy || data.coins.length < 20 || data.filters.page >= 100
              }
              onClick={() =>
                run({ ...data.filters, page: data.filters.page + 1 })
              }
              className="min-h-10 text-sm text-gold disabled:opacity-40"
            >
              Next page →
            </button>
          </div>
          <p className="mt-4 text-xs leading-5 text-fg-faint">
            {data.note} Trading volume alone does not establish organic demand
            or executable liquidity. Data by CoinGecko.
          </p>
        </Card>
      )}
    </div>
  );
}
