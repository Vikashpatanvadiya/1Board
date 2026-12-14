"use client";
import { useState } from "react";
import Link from "next/link";
import type { TokenVerdict } from "@/lib/types/terminal";
import { appendWatchReading, readingFromToken, WATCH_LIMIT } from "@/lib/analytics/watchlist";
import { readWatchlist, saveWatchlist } from "@/lib/store/watchlist";

export function WatchTokenButton({ token, amountUsd }: { token: TokenVerdict; amountUsd: number }) {
  const [message, setMessage] = useState("");
  function save() {
    try {
      if (!Number.isFinite(amountUsd) || amountUsd <= 0) throw new Error("Enter a positive position size.");
      const entries = readWatchlist();
      const existing = entries.find(item => item.mint === token.mint);
      if (!existing && entries.length >= WATCH_LIMIT) throw new Error("Watchlist is full. Remove a watch before adding another.");
      const reading = readingFromToken(token);
      const entry = appendWatchReading({ ...(existing ?? { mint: token.mint, name: token.symbol ?? token.name ?? token.mint, dropAlertPct: 25, readings: [] }), amountUsd }, reading);
      saveWatchlist([...entries.filter(item => item.mint !== token.mint), entry]);
      setMessage("Saved in this browser.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save this watch."); }
  }
  return <div className="mt-4 flex flex-wrap items-center gap-3 text-sm"><button type="button" onClick={save} className="rounded-lg border border-gold/50 px-4 py-2 font-semibold text-gold hover:bg-gold-muted">Watch this position</button><Link href="/watchlist" className="text-gold hover:underline">Open daily watchlist →</Link><span role="status" className="text-xs text-fg-soft">{message}</span></div>;
}
