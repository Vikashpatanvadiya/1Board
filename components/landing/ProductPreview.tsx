"use client";
import { LANDING_PREVIEW_EVENT } from "@/lib/landing-preview";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  LayoutDashboard,
  Compass,
  Bookmark,
  ScanLine,
  Activity,
  PanelTop,
} from "lucide-react";
import { OverviewMarket } from "@/components/modules/OverviewMarket";
import { Button } from "@/components/primitives/button";
import { useTokenVerdict } from "@/lib/api-terminal";
import { fmtCompact } from "@/lib/format";
const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
export function ProductPreview() {
  const [mode, setMode] = useState<"market" | "position">("market");
  const [previewRoute, setPreviewRoute] = useState<string | null>(null);
  const [frameReady, setFrameReady] = useState(false);
  const [frameError, setFrameError] = useState(false);
  const [frameVersion, setFrameVersion] = useState(0);
  useEffect(() => {
    const navigate = (event: Event) => {
      const route: unknown = (event as CustomEvent).detail;
      if (
        typeof route !== "string" ||
        !route.startsWith("/") ||
        route.startsWith("//")
      )
        return;
      setFrameReady(false);
      setFrameError(false);
      setFrameVersion((value) => value + 1);
      setPreviewRoute(route);
    };
    window.addEventListener(LANDING_PREVIEW_EVENT, navigate);
    return () => window.removeEventListener(LANDING_PREVIEW_EVENT, navigate);
  }, []);
  const [amount, setAmount] = useState("500");
  const {
    data: token,
    error,
    isLoading,
    mutate,
  } = useTokenVerdict(!previewRoute && mode === "position" ? MINT : null);
  const pool = token?.bestScreenedPool;
  const size = Number(amount);
  const valid = Number.isFinite(size) && size > 0;
  const capacity = pool?.screenedCapacityUsd;
  const within = valid && capacity != null && size <= capacity;
  function showMode(next: "market" | "position") {
    setPreviewRoute(null);
    setMode(next);
  }
  function interceptPreviewLink(event: React.MouseEvent<HTMLDivElement>) {
    const anchor = (event.target as Element).closest("a[href]");
    const href = anchor?.getAttribute("href");
    if (!href?.startsWith("/") || href.startsWith("//")) return;
    event.preventDefault();
    event.stopPropagation();
    setFrameReady(false);
    setFrameError(false);
    setFrameVersion((value) => value + 1);
    setPreviewRoute(href);
  }
  const previewUrl = previewRoute
    ? new URL(previewRoute, "https://control.local")
    : null;
  previewUrl?.searchParams.set("preview", "1");
  return (
    <div
      onClickCapture={interceptPreviewLink}
      className="landing-workspace overflow-hidden rounded-xl border border-line-strong bg-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-base px-4 py-3 md:px-6">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="font-mono text-xl text-gold">
            ^
          </span>
          <span className="text-xs text-fg-soft">
            Control <span className="mx-2 text-fg-faint">/</span> The workspace
          </span>
        </div>
        <div
          role="group"
          aria-label="Product preview"
          className="flex gap-1 rounded-lg border border-line p-1"
        >
          <Button
            variant={!previewRoute && mode === "market" ? "secondary" : "ghost"}
            size="sm"
            aria-pressed={!previewRoute && mode === "market"}
            onClick={() => showMode("market")}
          >
            <Activity data-icon="inline-start" />
            Market view
          </Button>
          <Button
            variant={
              !previewRoute && mode === "position" ? "secondary" : "ghost"
            }
            size="sm"
            aria-pressed={!previewRoute && mode === "position"}
            onClick={() => showMode("position")}
          >
            <ScanLine data-icon="inline-start" />
            Position check
          </Button>
        </div>
      </div>
      <div className="grid md:grid-cols-[160px_minmax(0,1fr)]">
        <nav
          aria-label="Preview shortcuts"
          className="hidden flex-col gap-2 border-r border-line bg-base p-3 md:flex"
        >
          <p className="control-eyebrow px-2 pb-2 pt-3">Workspace</p>
          {[
            { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
            { href: "/discover", label: "Discover", icon: Compass },
            { href: "/token", label: "Terminal", icon: PanelTop },
            { href: "/watchlist", label: "Watchlist", icon: Bookmark },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex min-h-10 items-center gap-2 rounded-md px-2 text-xs text-fg-soft hover:bg-raised hover:text-fg"
            >
              <item.icon aria-hidden="true" className="size-3.5" />
              {item.label}
            </Link>
          ))}
          <Link
            href="/dashboard"
            className="mt-auto flex min-h-10 items-center justify-between border-t border-line px-2 pt-3 text-xs text-gold"
          >
            Preview overview
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </Link>
        </nav>
        <div className="min-w-0 bg-base p-3 md:p-5">
          {previewRoute ? (
            <div className="relative min-h-[640px] overflow-hidden rounded-xl border border-line bg-panel">
              {!frameReady && (
                <div
                  role="status"
                  className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-panel text-sm text-fg-soft"
                >
                  {frameError
                    ? "The preview could not load."
                    : "Opening the workspace here…"}
                  {frameError && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        setFrameError(false);
                        setFrameVersion((value) => value + 1);
                      }}
                    >
                      Retry preview
                    </Button>
                  )}
                </div>
              )}
              <iframe
                key={`${previewRoute}:${frameVersion}`}
                src={`${previewUrl!.pathname}${previewUrl!.search}${previewUrl!.hash}`}
                title="Control workspace preview"
                className="h-[min(75vh,760px)] min-h-[640px] w-full border-0"
                onLoad={() => setFrameReady(true)}
                onError={() => setFrameError(true)}
                sandbox="allow-scripts allow-same-origin allow-forms allow-downloads allow-popups"
              />
            </div>
          ) : mode === "market" ? (
            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_230px]">
              <OverviewMarket />
              <aside className="flex flex-col gap-5 rounded-xl border border-line bg-panel p-5">
                <p className="control-eyebrow">Look a little closer</p>
                <h2 className="text-xl font-medium leading-snug">
                  A price tells you
                  <br />
                  where. Not how deep.
                </h2>
                <dl className="flex flex-col gap-5">
                  <div>
                    <dt className="text-sm font-medium">Reserves</dt>
                    <dd className="mt-1 text-xs leading-5 text-fg-soft">
                      What is held in a trading pool.
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium">Activity</dt>
                    <dd className="mt-1 text-xs leading-5 text-fg-soft">
                      Whether that market is still trading.
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium">Your position</dt>
                    <dd className="mt-1 text-xs leading-5 text-fg-soft">
                      How your size compares.
                    </dd>
                  </div>
                </dl>
                <button
                  onClick={() => showMode("position")}
                  className="flex min-h-10 items-center justify-between border-t border-line pt-4 text-xs text-gold"
                >
                  Try a position check
                  <ArrowUpRight aria-hidden="true" className="size-4" />
                </button>
              </aside>
            </div>
          ) : (
            <section
              aria-label="Interactive position screen"
              className="grid gap-5 rounded-xl border border-line bg-panel p-5 md:grid-cols-2 md:p-7"
            >
              <div className="flex flex-col gap-5">
                <div>
                  <p className="control-eyebrow">Jupiter / JUP</p>
                  <h2 className="mt-3 text-2xl font-medium leading-tight">
                    How much is
                    <br />
                    your position asking?
                  </h2>
                </div>
                <label
                  htmlFor="landing-position-size"
                  className="text-sm text-fg-soft"
                >
                  Position size · USD
                  <input
                    id="landing-position-size"
                    inputMode="decimal"
                    type="number"
                    min="1"
                    step="any"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    className="mt-2 block min-h-14 w-full rounded-lg border border-line-strong bg-base px-4 font-mono text-2xl text-fg"
                  />
                </label>
                <p className="max-w-sm text-xs leading-6 text-fg-faint">
                  Compare your amount with a reserve-and-volume screen. This is
                  research, not an execution quote.
                </p>
                <Button variant="outline" asChild>
                  <Link href={`/token/${MINT}`}>
                    Open the full Exit Lab
                    <ArrowUpRight data-icon="inline-end" />
                  </Link>
                </Button>
              </div>
              <div
                className="flex min-h-72 flex-col justify-center gap-5 rounded-lg border border-line bg-base p-5"
                aria-live="polite"
              >
                {isLoading && !token ? (
                  <p className="text-sm text-fg-soft">
                    Loading CoinGecko pool evidence…
                  </p>
                ) : !pool ? (
                  <>
                    <p className="text-lg font-medium">
                      {error
                        ? "Pool data is temporarily unavailable."
                        : "No complete pool screen is available."}
                    </p>
                    <p className="text-xs leading-6 text-fg-soft">
                      Missing evidence stays unknown. You can still open the
                      terminal to research other markets.
                    </p>
                    <Button variant="outline" onClick={() => mutate()}>
                      Check again
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="control-eyebrow">
                      Strongest indexed pool screen
                    </p>
                    <p className="font-mono text-4xl">
                      {fmtCompact(pool.screenedCapacityUsd)}
                    </p>
                    <p
                      className={`text-sm ${!valid ? "text-fg-soft" : within ? "text-positive" : "text-negative"}`}
                    >
                      {!valid
                        ? "Enter a positive position size."
                        : within
                          ? "Your amount is within this screen."
                          : "Your amount is above this screen."}
                    </p>
                    <div
                      className="h-2 overflow-hidden rounded-full bg-raised"
                      aria-hidden="true"
                    >
                      <div
                        className={`h-full ${within ? "bg-positive" : "bg-negative"}`}
                        style={{
                          width: `${valid && capacity ? Math.min(100, (size / capacity) * 100) : 0}%`,
                        }}
                      />
                    </div>
                    <p className="text-xs leading-5 text-fg-faint">
                      {pool.dex ?? "Indexed pool"} ·{" "}
                      {error || token?.stale
                        ? "Delayed reading"
                        : "Reported pool data"}
                      <br />
                      Source{" "}
                      {token?.generatedAt
                        ? new Date(token.generatedAt).toLocaleString("en-US", {
                            timeZone: "UTC",
                            timeZoneName: "short",
                          })
                        : "time unavailable"}
                      .
                    </p>
                    <p className="border-t border-line pt-3 text-xs leading-5 text-fg-faint">
                      Screen = the smaller of 2% of reserves and 25% of daily
                      volume. Indexed coverage can be incomplete.
                    </p>
                  </>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
