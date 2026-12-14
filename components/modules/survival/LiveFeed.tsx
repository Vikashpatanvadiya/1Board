"use client";

import type { LivePool } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { fmtCompact } from "@/lib/format";
import { useSurvivalStore } from "@/lib/store/use-survival-store";

interface LiveFeedProps {
  pools: LivePool[];
}

export function LiveFeed({ pools }: LiveFeedProps) {
  const openDrawer = useSurvivalStore((s) => s.openDrawer);

  return (
    <div className="max-h-[400px] space-y-2 overflow-y-auto pr-1">
      {pools.map((pool) => (
        <button
          key={pool.id}
          onClick={() => openDrawer(pool.id)}
          className="flex w-full items-center justify-between rounded-lg border border-line bg-base p-3 text-left transition-colors hover:border-line-strong hover:bg-raised"
        >
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-fg">{pool.name}</span>
              <Badge
                tone={
                  pool.status === "new"
                    ? "gold"
                    : pool.status === "alive"
                      ? "positive"
                      : "negative"
                }
              >
                {pool.status}
              </Badge>
            </div>
            <div className="mt-0.5 text-xs text-fg-faint">
              {pool.launchpadLabel} · {pool.age} old
              {pool.volume24hUsd > 0 && (
                <> · {fmtCompact(pool.volume24hUsd)} vol</>
              )}
            </div>
          </div>
          <div className="text-right">
            <div className="tnum font-mono text-sm text-fg">
              {fmtCompact(pool.currentLiquidity)}
            </div>
            <div
              className={
                "text-xs " +
                (pool.currentLiquidity >= pool.initialLiquidity
                  ? "text-positive"
                  : "text-negative")
              }
            >
              from {fmtCompact(pool.initialLiquidity)}
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}
