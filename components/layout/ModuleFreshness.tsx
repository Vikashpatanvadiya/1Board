"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { MODULE_INTERVALS, sourceTime } from "@/lib/freshness";

export function ModuleFreshness() {
  const path = usePathname();
  const segment = path.split("/")[1];
  const historical = segment === "recap";
  const moduleKey =
    segment === "field-note" || segment === "dashboard"
      ? "survival"
      : segment === "market"
        ? "market-intel"
        : segment === "movers"
          ? "top-movers"
          : segment;
  let key: string | null =
    moduleKey in MODULE_INTERVALS ? `/api/${moduleKey}` : null;
  if (segment === "token" && path.split("/")[2])
    key = `/api/token/${path.split("/")[2]}`;
  if (segment === "coins" && path.split("/")[2])
    key = `/api/coin/${path.split("/")[2]}`;
  if (historical)
    key = path.split("/")[2]
      ? `/api/recap?date=${path.split("/")[2]}`
      : "/api/recap";
  const [moverKey, setMoverKey] = useState("/api/top-movers?duration=24h");
  const [radarKey, setRadarKey] = useState("/api/radar?");
  useEffect(() => {
    const onSource = (event: Event) => {
      const url = (event as CustomEvent<{ url: string }>).detail.url;
      if (url.startsWith("/api/top-movers?duration=")) setMoverKey(url);
      if (url.startsWith("/api/radar?")) setRadarKey(url);
    };
    window.addEventListener("1board-source-status", onSource);
    return () => window.removeEventListener("1board-source-status", onSource);
  }, []);
  if (moduleKey === "top-movers") key = moverKey;
  if (moduleKey === "radar") key = radarKey;
  // Observe the same SWR entry used by the page; this component does not fetch.
  const { data, error, isValidating } = useSWR<{
    stale?: boolean;
    refreshCompletedAt?: string;
    generatedAt?: string;
    persistence?: string;
  }>(key);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  if (!key) return null;
  const time = sourceTime(data);
  const interval =
    MODULE_INTERVALS[moduleKey as keyof typeof MODULE_INTERVALS] ?? 60;
  const checkTime = data?.refreshCompletedAt ?? data?.generatedAt;
  const overdue = checkTime && now - Date.parse(checkTime) > interval * 2500;
  const delayed = !historical && (!!error || data?.stale || overdue);
  return (
    <div
      className={`mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3 text-xs ${delayed ? "border-gold/40 text-gold" : "border-line text-fg-soft"}`}
      role="status"
    >
      <span>
        {historical
          ? "Dated report · values reflect its recorded capture"
          : delayed
            ? "Refresh delayed · last available reading"
            : isValidating
              ? "Checking for updates…"
              : `Auto-refresh · ${interval}s`}
      </span>
      <span className="font-mono">
        {time
          ? `Source fetched ${new Date(time).toLocaleString("en-US", { timeZone: "UTC", timeZoneName: "short" })}`
          : "Source time pending"}
        {data?.persistence === "memory-only"
          ? " · storage unavailable, held in server memory"
          : ""}
      </span>
    </div>
  );
}
