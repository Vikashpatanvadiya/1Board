"use client";
import { useEffect, useState } from "react";
export function SourceWarnings() {
  const [sources, setSources] = useState<Record<string, string | null>>({});
  useEffect(() => {
    function update(event: Event) {
      const { url, stale, at } = (
        event as CustomEvent<{ url: string; stale: boolean; at: string | null }>
      ).detail;
      setSources((previous) => {
        const next = { ...previous };
        if (stale) next[url] = at;
        else delete next[url];
        return next;
      });
    }
    window.addEventListener("1board-source-status", update);
    return () => window.removeEventListener("1board-source-status", update);
  }, []);
  if (!Object.keys(sources).length) return null;
  const labels: Record<string, string> = {
    survival: "Pool study",
    narratives: "Sector rotation",
    treasury: "Company holdings",
    "market-intel": "Market pulse",
    "global-defi": "DeFi overview",
    "top-movers": "Top movers",
    "newly-listed": "New listings",
    "trending-pools": "Trending pools",
    token: "Token analysis",
    coin: "Asset details",
  };
  return (
    <div
      role="status"
      className="border-b border-gold/30 bg-gold-muted px-4 py-2 text-xs text-gold"
    >
      Some sources are delayed:{" "}
      {Object.entries(sources)
        .map(
          ([url, at]) =>
            `${labels[url.split("/")[2]?.split("?")[0]] ?? "Market data"}${at ? ` (source ${new Date(at).toLocaleString("en-US", { timeZone: "UTC", timeZoneName: "short" })})` : ""}`,
        )
        .join("; ")}
      . Saved readings may be shown.
    </div>
  );
}
