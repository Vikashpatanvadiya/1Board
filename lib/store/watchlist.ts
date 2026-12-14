"use client";
import { useEffect, useState } from "react";
import { parseWatchlist, type WatchEntry } from "@/lib/analytics/watchlist";

const KEY = "1board-watchlist-v1";
const EVENT = "1board-watchlist-changed";
export function readWatchlist(): WatchEntry[] { return parseWatchlist(localStorage.getItem(KEY) ?? "[]"); }
export function saveWatchlist(entries: WatchEntry[]) {
  const text = JSON.stringify(entries);
  parseWatchlist(text);
  localStorage.setItem(KEY, text);
  window.dispatchEvent(new Event(EVENT));
}
export function useWatchlist() {
  const [entries, setEntries] = useState<WatchEntry[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const sync = () => {
      try { setEntries(readWatchlist()); setError(null); } catch { setError("Browser storage is unavailable or the saved watchlist cannot be read. Existing data has not been overwritten."); }
      setReady(true);
    };
    sync(); window.addEventListener(EVENT, sync); window.addEventListener("storage", sync);
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);
  return { entries, ready, error };
}
