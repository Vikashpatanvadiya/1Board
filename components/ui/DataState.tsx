"use client";

import type { ReactNode } from "react";
import { ApiError } from "@/lib/api";

/** Skeleton block, sized to whatever it is standing in for. */
export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded bg-[var(--bg-elevated)] ${className}`}
      aria-hidden
    />
  );
}

export function LoadingPanel({ rows = 4, label }: { rows?: number; label?: string }) {
  return (
    <div className="space-y-3" role="status" aria-busy="true">
      {label && <span className="sr-only">{label}</span>}
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={`h-4 ${i === 0 ? "w-1/3" : "w-full"}`} />
      ))}
    </div>
  );
}

/**
 * Error state. A missing API key is by far the most likely failure for someone
 * running this for the first time, so it gets its own instructions rather than
 * a generic message.
 */
export function ErrorPanel({
  error,
  onRetry,
}: {
  error: ApiError | Error;
  onRetry?: () => void;
}) {
  const missingKey = error instanceof ApiError && error.isMissingKey;

  return (
    <div className="rounded-xl border border-[var(--negative-muted)] bg-[var(--negative-muted)] p-5">
      <h3 className="text-sm font-semibold text-negative">
        {missingKey ? "CoinGecko API key not configured" : "Could not load data"}
      </h3>

      {missingKey ? (
        <div className="mt-2 space-y-2 text-sm text-fg-soft">
          <p>This dashboard reads live data and needs a key to start.</p>
          <pre className="overflow-x-auto rounded bg-base p-3 font-mono text-xs text-fg-soft">
{`cp .env.example .env.local
# add COINGECKO_API_KEY=CG-...
npm run collect`}
          </pre>
          <p>
            A free Demo key takes a minute at{" "}
            <a
              className="text-gold hover:underline"
              href="https://www.coingecko.com/en/developers/dashboard"
              target="_blank"
              rel="noreferrer"
            >
              coingecko.com/en/developers/dashboard
            </a>
            .
          </p>
        </div>
      ) : (
        <p className="mt-2 text-sm text-fg-soft">{error.message}</p>
      )}

      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-3 rounded-lg border border-line-strong px-3 py-1.5 text-xs font-medium text-fg hover:bg-raised"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyPanel({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong p-6 text-center">
      <h3 className="text-sm font-semibold text-fg">{title}</h3>
      {children && <div className="mt-2 text-sm text-fg-soft">{children}</div>}
    </div>
  );
}

/** "accruing" marker for a figure whose cohort has not matured yet. */
export function Accruing({ hint }: { hint?: string }) {
  return (
    <span className="text-fg-faint" title={hint}>
      —
    </span>
  );
}
