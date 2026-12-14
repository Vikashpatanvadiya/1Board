"use client";

import { useUsage } from "@/lib/api";
import { Badge } from "@/components/ui/Badge";
import { ConnectButton } from "@/components/solana/ConnectButton";
import { GlobalSearch } from "@/components/layout/GlobalSearch";

export function Header({ onMenu }: { onMenu: () => void }) {
  const { data } = useUsage();

  const used = data?.used ?? 0;
  const limit = data?.limit ?? 0;
  const pct = limit > 0 ? Math.round((used / limit) * 100) : 0;
  const tone = pct >= 90 ? "negative" : pct >= 70 ? "gold" : "positive";

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-panel/80 px-4 py-3 backdrop-blur md:px-6">
      <button
        onClick={onMenu}
        className="rounded-lg border border-line p-2 text-fg-soft transition-colors hover:border-line-strong lg:hidden"
        aria-label="Open menu"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Global search — takes up the middle of the header */}
      <GlobalSearch />

      <div className="ml-auto flex items-center gap-3 shrink-0">
        {!data ? null : !data.configured ? (
          <Badge tone="negative">no API key</Badge>
        ) : (
          <>
            <Badge tone="neutral">{data.plan}</Badge>
            <span className="tnum hidden font-mono text-xs text-fg-soft sm:block">
              {used.toLocaleString()} / {limit.toLocaleString()}
            </span>
            <Badge tone={tone}>{pct}%</Badge>
          </>
        )}
        <ConnectButton />
      </div>
    </header>
  );
}
