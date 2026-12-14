"use client";

import { Term } from "@/components/onboarding/Term";
import { glossaryForLabel } from "@/lib/glossary";
import { useState, useMemo } from "react";
import Link from "next/link";
import useSWR from "swr";
import { VerdictChip } from "@/components/modules/VerdictChip";
import { Badge } from "@/components/ui/Badge";
import {
  LoadingPanel,
  ErrorPanel,
  EmptyPanel,
} from "@/components/ui/DataState";
import { fmtCompact, fmtAgo, fmtPrice } from "@/lib/format";
import { reportSource } from "@/lib/source-status";
import { ApiError } from "@/lib/api";
import type { RadarPayload, RadarRow } from "@/lib/types/terminal";
import { SECTORS } from "@/lib/sector-mapping";

type SortKey =
  | "rankScore"
  | "liquidityUsd"
  | "liquidityRetention"
  | "survivalScore"
  | "ageHours";

const FILTER_CHIPS = [
  { key: "new7d", label: "New under 7d" },
  { key: "rising", label: "Rising liquidity" },
  { key: "survivors", label: "Survivors only" },
  { key: "lowConc", label: "Low concentration" },
] as const;

type FilterKey = (typeof FILTER_CHIPS)[number]["key"];

function fmt(r: number | null): string {
  if (r === null) return "—";
  return `${Math.round(r * 100)}%`;
}

async function fetcher(url: string): Promise<RadarPayload> {
  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok)
      throw new ApiError(res.status, "fetch_failed", `${res.status}`);
    const data = await res.json();
    reportSource(url, data);
    return data;
  } catch (error) {
    reportSource(url, null, true);
    throw error;
  }
}

export function RadarTable() {
  const [activeFilters, setActiveFilters] = useState<Set<FilterKey>>(new Set());
  const [sectorFilter, setSectorFilter] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("rankScore");
  const [sortAsc, setSortAsc] = useState(false);

  const params = new URLSearchParams();
  if (activeFilters.has("survivors")) params.set("survivors", "1");
  if (activeFilters.has("rising")) params.set("rising", "1");
  if (activeFilters.has("lowConc")) params.set("lowConc", "1");
  if (activeFilters.has("new7d")) params.set("maxAgeDays", "7");
  if (sectorFilter) params.set("sector", sectorFilter);

  const { data, error, isLoading } = useSWR<RadarPayload, ApiError>(
    `/api/radar?${params.toString()}`,
    fetcher,
    {
      revalidateOnFocus: true,
      refreshInterval: 30_000,
      keepPreviousData: true,
    },
  );

  const rows = useMemo(() => {
    if (!data?.rows) return [];
    return [...data.rows].sort((a, b) => {
      const av = a[sortKey] ?? (sortAsc ? Infinity : -Infinity);
      const bv = b[sortKey] ?? (sortAsc ? Infinity : -Infinity);
      return sortAsc
        ? (av as number) - (bv as number)
        : (bv as number) - (av as number);
    });
  }, [data, sortKey, sortAsc]);

  function toggleFilter(key: FilterKey) {
    setActiveFilters((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  }

  function SortTh({ k, label }: { k: SortKey; label: string }) {
    const term = glossaryForLabel(label);
    return (
      <th
        className="pr-4 text-left font-medium text-fg-faint"
        aria-sort={
          sortKey === k ? (sortAsc ? "ascending" : "descending") : "none"
        }
      >
        <span className="inline-flex items-center gap-1">
          <button
            className="min-h-10 whitespace-nowrap hover:text-fg"
            onClick={() => handleSort(k)}
          >
            {label}
            {sortKey === k && (
              <span className="ml-1">{sortAsc ? "↑" : "↓"}</span>
            )}
          </button>
          {term && (
            <Term term={term}>
              <span className="sr-only">Explain {label}</span>
            </Term>
          )}
        </span>
      </th>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter chips */}
      <div className="flex flex-wrap gap-2">
        {FILTER_CHIPS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => toggleFilter(key)}
            className={
              "min-h-10 rounded-md border px-3 py-1 text-xs font-medium transition-colors " +
              (activeFilters.has(key)
                ? "border-gold bg-gold/10 text-gold"
                : "border-line text-fg-soft hover:border-line-strong hover:text-fg")
            }
          >
            {label}
          </button>
        ))}

        <select
          aria-label="Filter by sector"
          value={sectorFilter ?? ""}
          onChange={(e) => setSectorFilter(e.target.value || null)}
          className="min-h-10 rounded-md border border-line bg-panel px-3 py-1 text-xs text-fg-soft hover:border-line-strong focus-visible:ring-2 focus-visible:ring-gold"
        >
          <option value="">All sectors</option>
          {SECTORS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        {(activeFilters.size > 0 || sectorFilter) && (
          <button
            onClick={() => {
              setActiveFilters(new Set());
              setSectorFilter(null);
            }}
            className="min-h-10 rounded-md border border-line px-3 py-1 text-xs text-fg-faint hover:text-fg"
          >
            Clear
          </button>
        )}

        <span className="ml-auto self-center text-xs text-fg-faint">
          {data ? `${rows.length} observed pools` : ""}
        </span>
      </div>

      <p className="text-xs leading-6 text-fg-soft">
        Mature tracked pools appear first. New pools remain unrated until 24
        hours of age; retention needs an initial reserve observation. Open a
        token for available price, activity, and position screening.
      </p>
      {error && <ErrorPanel error={error} />}
      {isLoading && !data && <LoadingPanel rows={8} label="Loading radar" />}

      {data && rows.length === 0 && (
        <EmptyPanel title="No tokens match these filters">
          Try removing some filters or waiting for more survival data to
          accumulate.
        </EmptyPanel>
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-raised/50">
              <tr>
                <th className="pb-2 pl-4 pr-4 pt-3 text-left text-[10px] uppercase tracking-wide text-fg-faint font-medium">
                  Token
                </th>
                <SortTh k="ageHours" label="Age" />
                <SortTh k="liquidityUsd" label="Liquidity" />
                <SortTh k="liquidityRetention" label="Retention" />
                <th className="pr-4 text-left font-medium text-fg-faint">
                  Price
                </th>
                <th className="pr-4 text-left font-medium text-fg-faint">
                  <Term term="volume">24h traded</Term>
                </th>
                <SortTh k="survivalScore" label="Score" />
                <th className="pb-2 pr-4 text-left text-[10px] uppercase tracking-wide text-fg-faint font-medium">
                  Verdict
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 100).map((row, index) => (
                <RowItem
                  key={row.poolAddress ?? `${row.mint}:${index}`}
                  row={row}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && (
        <p className="text-[10px] text-fg-faint">
          {rows.length > 100 && `Showing top 100 of ${rows.length} pools. `}
          Current reserves are refreshed from CoinGecko. Scores use the observed
          pool sample; they are not investment recommendations. Open a pool’s
          token for a full analysis. Snapshot: {fmtAgo(data.capturedAt)}.
        </p>
      )}
    </div>
  );
}

function RowItem({ row }: { row: RadarRow }) {
  const ageLabel =
    row.ageHours < 1
      ? `${Math.max(0, Math.floor(row.ageHours * 60))}m`
      : row.ageHours < 24
        ? `${Math.floor(row.ageHours)}h`
        : `${Math.round(row.ageHours / 24)}d`;

  return (
    <tr className="border-b border-line/40 hover:bg-raised/50 transition-colors">
      <td className="py-2.5 pl-4 pr-4">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-full bg-raised shrink-0 flex items-center justify-center text-[9px] text-fg-faint font-bold">
            {row.symbol?.slice(0, 2) ?? "?"}
          </div>
          <div className="min-w-0">
            <Link
              href={`/token/${row.mint}`}
              className="flex min-h-10 max-w-[160px] items-center truncate text-xs font-medium text-fg hover:text-gold"
            >
              {row.name ?? row.mint.slice(0, 10) + "…"}
            </Link>
            {row.symbol && (
              <div className="font-mono text-[10px] text-fg-faint uppercase">
                {row.symbol}
              </div>
            )}
          </div>
        </div>
      </td>
      <td className="py-2.5 pr-4 text-xs text-fg-soft tabular-nums">
        {ageLabel}
      </td>
      <td className="py-2.5 pr-4 text-xs tabular-nums text-fg">
        {row.liquidityUsd !== null
          ? row.liquidityUsd > 0 && row.liquidityUsd < 1
            ? "<$1"
            : fmtCompact(row.liquidityUsd)
          : "—"}
      </td>
      <td className="py-2.5 pr-4 text-xs tabular-nums">
        {row.liquidityRetention !== null ? (
          <span
            className={
              row.liquidityRetention >= 0.5
                ? "text-positive"
                : row.liquidityRetention >= 0.2
                  ? "text-[#eab308]"
                  : "text-negative"
            }
          >
            {fmt(row.liquidityRetention)}
          </span>
        ) : (
          <span className="text-fg-faint">—</span>
        )}
      </td>
      <td className="py-2.5 pr-4 font-mono text-xs text-fg-soft">
        {row.priceUsd != null ? fmtPrice(row.priceUsd) : "—"}
      </td>
      <td className="py-2.5 pr-4 font-mono text-xs text-fg-soft">
        {row.volume24hUsd != null ? fmtCompact(row.volume24hUsd) : "—"}
      </td>
      <td className="py-2.5 pr-4 tabular-nums text-xs font-semibold">
        {row.survivalScore !== null ? (
          <span
            style={{
              color:
                row.survivalScore >= 60
                  ? "var(--positive)"
                  : row.survivalScore >= 30
                    ? "#eab308"
                    : "var(--negative)",
            }}
          >
            {row.survivalScore}
          </span>
        ) : (
          <span className="text-fg-faint text-[10px]">observing</span>
        )}
      </td>
      <td className="py-2.5 pr-4">
        <VerdictChip
          verdict={row.verdict}
          size="sm"
          href={
            row.verdict === "watch"
              ? `/watchlist?mint=${encodeURIComponent(row.mint)}`
              : undefined
          }
          actionLabel={`Set up a watch for ${row.name ?? row.symbol ?? "this token"}`}
        />
      </td>
    </tr>
  );
}
