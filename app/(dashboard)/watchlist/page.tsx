"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import {
  appendWatchReading,
  compareWatch,
  readingFromToken,
  WATCH_LIMIT,
  type WatchEntry,
} from "@/lib/analytics/watchlist";
import {
  readWatchlist,
  saveWatchlist,
  useWatchlist,
} from "@/lib/store/watchlist";
import { selectBestScreenedPool } from "@/lib/analytics/exit-reality";
import type { TokenVerdict } from "@/lib/types/terminal";

const money = (value: number | null) =>
  value === null
    ? "Unknown"
    : value > 0 && value < 1
      ? "<$1"
      : `$${Math.floor(value).toLocaleString()}`;
const date = (at: string) =>
  new Date(at).toLocaleString("en-US", {
    timeZone: "UTC",
    timeZoneName: "short",
  });

async function getToken(mint: string): Promise<TokenVerdict> {
  const response = await fetch(`/api/token/${encodeURIComponent(mint)}`, {
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok)
    throw new Error(
      `Token check failed (${response.status}). Previous reading preserved.`,
    );
  const token = (await response.json()) as TokenVerdict;
  if (token.mint !== mint)
    throw new Error("Token response did not match the watched mint.");
  return token;
}

export default function WatchlistPage() {
  const { entries, ready, error } = useWatchlist();
  const [mint, setMint] = useState("");
  const [amount, setAmount] = useState("500");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const positionInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [checks, setChecks] = useState<Record<string, string>>({});

  useEffect(() => {
    const address = new URL(window.location.href).searchParams.get("mint");
    if (address && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
      setMint(address);
      setMessage(
        "Token selected from Radar. Choose your position size, then add the watch.",
      );
      positionInput.current?.focus();
    }
  }, []);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    const address = mint.trim();
    const size = Number(amount);
    if (
      !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address) ||
      !Number.isFinite(size) ||
      size <= 0
    ) {
      setMessage("Enter a valid Solana mint and a positive position size.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setMessage("Checking pool evidence…");
    try {
      const initial = readWatchlist();
      if (
        !initial.some((item) => item.mint === address) &&
        initial.length >= WATCH_LIMIT
      )
        throw new Error("Maximum 10 watches. Remove one to add another.");
      const token = await getToken(address);
      const reading = readingFromToken(token);
      const current = readWatchlist();
      const existing = current.find((item) => item.mint === address);
      if (!existing && current.length >= WATCH_LIMIT)
        throw new Error("Watchlist is full.");
      const entry = appendWatchReading(
        {
          ...(existing ?? {
            mint: address,
            name: token.symbol ?? token.name ?? address,
            dropAlertPct: 25,
            readings: [],
          }),
          amountUsd: size,
        },
        reading,
      );
      saveWatchlist([
        ...current.filter((item) => item.mint !== address),
        entry,
      ]);
      setMint("");
      setMessage("Watch saved. Check again later to see changes.");
    } catch (failure) {
      setMessage(
        failure instanceof Error ? failure.message : "Could not add watch.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function checkAll() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setChecks({});
    try {
      for (const item of readWatchlist()) {
        setMessage(`Checking ${item.name}…`);
        try {
          const reading = readingFromToken(await getToken(item.mint));
          const current = readWatchlist();
          const existing = current.find((entry) => entry.mint === item.mint);
          if (!existing) continue;
          const updated = appendWatchReading(existing, reading);
          saveWatchlist(
            current.map((entry) =>
              entry.mint === item.mint ? updated : entry,
            ),
          );
          setChecks((previous) => ({
            ...previous,
            [item.mint]:
              updated === existing
                ? "Same source snapshot; no new history entry."
                : "New reading saved.",
          }));
        } catch (failure) {
          setChecks((previous) => ({
            ...previous,
            [item.mint]:
              failure instanceof Error
                ? failure.message
                : "Check failed; previous reading preserved.",
          }));
        }
      }
      setMessage("Watchlist check complete.");
    } catch {
      setMessage("Unable to read browser storage.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const checkRef = useRef(checkAll);
  checkRef.current = checkAll;
  useEffect(() => {
    if (!ready || !entries.length || error) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine)
        void checkRef.current();
    }, 60_000);
    return () => clearInterval(timer);
  }, [ready, entries.length, error]);
  const prioritized = [...entries].sort(
    (a, b) =>
      Number(compareWatch(b).crossedBelow) -
      Number(compareWatch(a).crossedBelow),
  );
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <p className="text-xs uppercase tracking-widest text-gold">
          Daily watchlist
        </p>
        <h1 className="mt-2 text-3xl font-bold">
          What changed for your positions?
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-fg-soft">
          Save a mint and position size. Return to compare pool capacity with
          your previous check and review the changes that need attention.
          Watches stay in this browser; checks run every minute while this page
          is visible, or when you press the button.
        </p>
      </div>
      <Card>
        <form onSubmit={add} className="flex flex-wrap items-end gap-3">
          <label className="min-w-0 flex-1 text-xs text-fg-soft">
            Solana mint
            <input
              aria-label="Watch mint"
              value={mint}
              onChange={(event) => setMint(event.target.value)}
              className="mt-2 block w-full min-w-[200px] rounded-lg border border-line bg-raised p-3 font-mono text-sm text-fg"
              placeholder="Paste mint address"
            />
          </label>
          <label className="text-xs text-fg-soft">
            Position in USD
            <input
              ref={positionInput}
              aria-label="Watch position size"
              type="number"
              min="1"
              step="any"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="mt-2 block w-36 rounded-lg border border-line bg-raised p-3 text-sm text-fg"
            />
          </label>
          <button
            disabled={!ready || busy || !!error}
            className="rounded-lg bg-gold px-4 py-3 text-sm font-semibold text-black disabled:opacity-40"
          >
            Add watch
          </button>
        </form>
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-fg-soft">
          {entries.length} / {WATCH_LIMIT} watches · latest 30 readings per
          token
        </span>
        <button
          onClick={checkAll}
          disabled={busy || !entries.length || !!error}
          className="rounded-lg border border-gold/50 px-4 py-2 text-sm font-semibold text-gold disabled:opacity-40"
        >
          {busy ? "Checking…" : "Check all watches"}
        </button>
      </div>
      <p role="status" className="text-sm text-gold">
        {error ?? message}
      </p>
      {!ready ? (
        <p className="text-sm text-fg-soft">Loading your watches…</p>
      ) : (
        !entries.length && (
          <Card>
            <h2 className="font-semibold">
              Start with a position you actually follow
            </h2>
            <p className="mt-2 text-sm text-fg-soft">
              Add its mint above, or open a token in Exit Lab and choose “Watch
              this position.” Your first reading becomes the baseline. A second
              distinct reading enables change alerts.
            </p>
            <Link href="/token" className="mt-4 inline-block text-sm text-gold">
              Explore a token →
            </Link>
          </Card>
        )
      )}
      {prioritized.map((entry) => (
        <WatchCard
          key={`${entry.mint}:${entry.amountUsd}:${entry.dropAlertPct}`}
          entry={entry}
          disabled={busy || !!error}
          checkMessage={checks[entry.mint]}
          onMessage={setMessage}
        />
      ))}
      <p className="text-xs leading-5 text-fg-faint">
        Data by CoinGecko. Capacity uses the smaller of 2% of pool reserves and
        25% of trailing 24h volume. Change alerts compare the same pool
        addresses across the last two distinct captures. Checks run every minute
        while visible. No monitoring or push notifications run after this page
        is closed. Clearing browser storage removes these watches.
      </p>
    </div>
  );
}

function WatchCard({
  entry,
  disabled,
  checkMessage,
  onMessage,
}: {
  entry: WatchEntry;
  disabled: boolean;
  checkMessage?: string;
  onMessage: (message: string) => void;
}) {
  const [size, setSize] = useState(String(entry.amountUsd));
  const [drop, setDrop] = useState(String(entry.dropAlertPct));
  const result = compareWatch(entry);
  const latest = entry.readings[entry.readings.length - 1];
  function edit(remove = false) {
    try {
      const amountUsd = Number(size);
      const dropAlertPct = Number(drop);
      if (
        !remove &&
        (!Number.isFinite(amountUsd) ||
          amountUsd <= 0 ||
          !Number.isFinite(dropAlertPct) ||
          dropAlertPct < 1 ||
          dropAlertPct > 100)
      )
        throw new Error(
          "Use a positive position and a decline alert between 1% and 100%.",
        );
      const current = readWatchlist();
      saveWatchlist(
        remove
          ? current.filter((item) => item.mint !== entry.mint)
          : current.map((item) =>
              item.mint === entry.mint
                ? { ...item, amountUsd, dropAlertPct }
                : item,
            ),
      );
      onMessage(
        remove
          ? "Watch removed."
          : "Watch settings saved. Comparisons now use the updated position size.",
      );
    } catch (failure) {
      onMessage(
        failure instanceof Error ? failure.message : "Could not save watch.",
      );
    }
  }
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href={`/token/${entry.mint}`}
            className="text-xl font-bold text-fg hover:text-gold"
          >
            {entry.name} →
          </Link>
          <p className="mt-1 break-all font-mono text-[10px] text-fg-faint">
            {entry.mint}
          </p>
        </div>
        <span
          className={`rounded-lg px-3 py-2 text-xs font-semibold ${result.capacity !== null && result.capacity < entry.amountUsd ? "bg-negative/10 text-negative" : "bg-raised text-fg-soft"}`}
        >
          {result.capacity === null
            ? "No reading"
            : result.capacity < entry.amountUsd
              ? "Position exceeds screen"
              : "Within captured thresholds"}
        </span>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div>
          <p className="text-xs text-fg-faint">Best observed capacity</p>
          <p className="mt-1 font-mono text-2xl">{money(result.capacity)}</p>
        </div>
        <div>
          <p className="text-xs text-fg-faint">Change across shared pools</p>
          <p className="mt-1 font-mono text-2xl">
            {result.changePct === null
              ? "—"
              : `${result.changePct > 0 ? "+" : ""}${result.changePct.toFixed(1)}%`}
          </p>
          <p className="text-xs text-fg-faint">
            {result.comparable} comparable pools
          </p>
        </div>
        <div>
          <p className="text-xs text-fg-faint">Latest capture</p>
          <p className="mt-1 text-sm">
            {latest ? date(latest.at) : "Not captured"}
          </p>
          {latest && Date.now() - Date.parse(latest.at) > 15 * 60_000 && (
            <p className="mt-1 text-xs text-gold">
              Older reading — check again
            </p>
          )}
        </div>
      </div>
      <ul className="mt-4 space-y-1 rounded-lg bg-raised p-4 text-sm text-fg-soft">
        {result.signals.map((signal) => (
          <li key={signal}>{signal}</li>
        ))}
      </ul>
      {latest?.partial && (
        <p className="mt-2 text-xs text-gold">
          Partial pool coverage in this reading.
        </p>
      )}
      {checkMessage && (
        <p role="status" className="mt-2 text-xs text-gold">
          {checkMessage}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-xs text-fg-soft">
          Position USD
          <input
            aria-label={`Position size for ${entry.name}`}
            value={size}
            type="number"
            min="1"
            step="any"
            onChange={(event) => setSize(event.target.value)}
            className="mt-1 block w-32 rounded border border-line bg-raised p-2 text-fg"
          />
        </label>
        <label className="text-xs text-fg-soft">
          Capacity decline alert %
          <input
            aria-label={`Decline alert for ${entry.name}`}
            value={drop}
            type="number"
            min="1"
            max="100"
            onChange={(event) => setDrop(event.target.value)}
            className="mt-1 block w-32 rounded border border-line bg-raised p-2 text-fg"
          />
        </label>
        <button
          disabled={disabled}
          onClick={() => edit()}
          className="rounded border border-line px-3 py-2 text-sm text-fg-soft disabled:opacity-40"
        >
          Save settings
        </button>
        <button
          disabled={disabled}
          onClick={() => edit(true)}
          className="px-3 py-2 text-sm text-fg-faint disabled:opacity-40"
        >
          Remove
        </button>
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-gold">
          Observation history ({entry.readings.length})
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-fg-faint">
                <th className="p-2">Captured</th>
                <th>Capacity</th>
                <th>Venue</th>
                <th>Pools</th>
              </tr>
            </thead>
            <tbody>
              {[...entry.readings].reverse().map((reading) => {
                const best = selectBestScreenedPool(reading.pools);
                return (
                  <tr key={reading.at} className="border-t border-line">
                    <td className="p-2">{date(reading.at)}</td>
                    <td>{money(best?.screenedCapacityUsd ?? 0)}</td>
                    <td>{best?.dex ?? "No active venue"}</td>
                    <td>
                      {reading.pools.length}
                      {reading.partial ? " (partial)" : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  );
}
