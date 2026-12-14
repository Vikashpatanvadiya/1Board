"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRecapIndex } from "@/lib/api";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ErrorPanel, LoadingPanel } from "@/components/ui/DataState";
import { fmtAgo } from "@/lib/format";

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function pad(n: number) {
  return n.toString().padStart(2, "0");
}

export default function RecapPage() {
  const { data, error, isLoading, mutate } = useRecapIndex();

  const today = useMemo(() => new Date(), []);
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const days = daysInMonth(year, month);
  const firstWeekday = new Date(year, month, 1).getDay();

  const monthLabel = new Date(year, month).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Only dates with a stored recap are navigable — a recap is a point-in-time
  // artefact and cannot be reconstructed for a day that was never captured.
  const available = useMemo(() => new Set(data?.dates ?? []), [data]);

  const prev = () => {
    if (month === 0) {
      setYear(year - 1);
      setMonth(11);
    } else setMonth(month - 1);
  };

  const next = () => {
    if (month === 11) {
      setYear(year + 1);
      setMonth(0);
    } else setMonth(month + 1);
  };

  if (error) {
    return (
      <div className="space-y-6">
        <Header />
        <ErrorPanel error={error} onRetry={() => mutate()} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Header />
      <div className="flex flex-wrap gap-3">
        {data?.dates.length ? (
          <Link
            href={`/recap/${[...data.dates].sort().reverse()[0]}`}
            className="inline-flex min-h-11 items-center rounded-lg bg-gold px-4 text-sm font-medium text-base"
          >
            Open latest media studio →
          </Link>
        ) : null}
        <Link
          href={`/recap/${new Date().toISOString().slice(0, 10)}`}
          className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-sm text-fg-soft"
        >
          Open today’s edition
        </Link>
      </div>
      <Card>
        <CardTitle
          right={
            <Badge tone={available.size > 0 ? "gold" : "neutral"}>
              {available.size} recap{available.size === 1 ? "" : "s"} captured
            </Badge>
          }
        >
          Archive
        </CardTitle>

        {isLoading ? (
          <LoadingPanel rows={5} label="Loading recap archive" />
        ) : (
          <>
            <div className="flex items-center justify-between">
              <Button variant="ghost" onClick={prev}>
                &larr;
              </Button>
              <span className="text-sm font-semibold text-fg">
                {monthLabel}
              </span>
              <Button variant="ghost" onClick={next}>
                &rarr;
              </Button>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs font-medium text-fg-faint">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: firstWeekday }, (_, i) => (
                <div key={`blank-${i}`} />
              ))}
              {Array.from({ length: days }, (_, i) => i + 1).map((d) => {
                const dateStr = `${year}-${pad(month + 1)}-${pad(d)}`;
                const isToday =
                  d === today.getDate() &&
                  month === today.getMonth() &&
                  year === today.getFullYear();
                const has = available.has(dateStr);

                const cell = (
                  <div
                    className={
                      "flex aspect-square flex-col items-center justify-center rounded-lg border text-sm transition-colors " +
                      (has
                        ? "cursor-pointer border-line-strong bg-raised text-fg hover:border-gold"
                        : isToday
                          ? "border-gold bg-[var(--accent-gold-muted)] font-bold text-gold"
                          : "border-transparent text-fg-faint")
                    }
                  >
                    {d}
                    {has && (
                      <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-gold" />
                    )}
                  </div>
                );

                return has ? (
                  <Link key={d} href={`/recap/${dateStr}`}>
                    {cell}
                  </Link>
                ) : (
                  <div key={d}>{cell}</div>
                );
              })}
            </div>
          </>
        )}
      </Card>

      {!isLoading && available.size === 0 && (
        <Card>
          <CardTitle>No recaps captured yet</CardTitle>
          <p className="text-sm leading-6 text-fg-soft">
            Recaps are generated once a day from that day&apos;s market data and
            stored. Nothing is backfilled, because a recap for a past day would
            have to be rebuilt from today&apos;s prices — which would make it
            fiction.
          </p>
          <pre className="mt-3 overflow-x-auto rounded bg-base p-3 font-mono text-xs text-fg-soft">
            {`npm run collect recap    # capture today
# or let the Vercel cron at /api/cron/recap run daily`}
          </pre>
        </Card>
      )}

      {data?.updatedAt && (
        <p className="text-center text-xs text-fg-faint">
          Archive last updated {fmtAgo(data.updatedAt)}. Data by CoinGecko.
        </p>
      )}
    </div>
  );
}

function Header() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">
        Daily recap & media
      </h1>
      <p className="mt-1 text-sm text-fg-soft">
        Turn a captured Solana market edition into a video, PNG, captions, and
        editable X drafts. Open a stored date to create from its recorded
        figures.
      </p>
    </div>
  );
}
