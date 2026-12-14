"use client";

import type { DeployerHistory } from "@/lib/types/terminal";
import type { PriorLaunchResult } from "@/lib/solana/deployer";
import { Badge } from "@/components/ui/Badge";

interface Props {
  deployer: DeployerHistory;
  launches?: PriorLaunchResult[];
  incomplete?: boolean;
}

const CLASSIFICATION_BADGE: Record<string, { tone: "positive" | "negative" | "neutral"; label: string }> = {
  survivor: { tone: "positive", label: "Survivor" },
  dead: { tone: "negative", label: "Dead (7d)" },
  unverified: { tone: "neutral", label: "Unverified" },
};

export function DeployerHistoryPanel({ deployer, launches = [], incomplete = false }: Props) {
  if (deployer.status === "unknown") {
    return (
      <div className="rounded-xl border border-line bg-base p-4 text-sm text-fg-faint">
        {deployer.reason}
      </div>
    );
  }

  if (deployer.status === "first_launch") {
    return (
      <div className="rounded-xl border border-line bg-base p-4">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🌱</span>
          <div>
            <div className="text-sm font-semibold text-fg">First Launch</div>
            <div className="text-xs text-fg-soft">{deployer.reason}</div>
          </div>
        </div>
        {deployer.address && (
          <a
            href={`https://solscan.io/account/${deployer.address}`}
            target="_blank"
            rel="noreferrer"
            className="mt-3 block font-mono text-xs text-fg-faint hover:text-gold transition-colors"
          >
            {deployer.address.slice(0, 8)}…{deployer.address.slice(-8)} ↗
          </a>
        )}
      </div>
    );
  }

  // Known deployer with history
  const trustPct = deployer.trustRatio !== null
    ? Math.round(deployer.trustRatio * 100)
    : null;

  const trustColor =
    trustPct === null ? "text-fg-faint" :
    trustPct >= 40 ? "text-positive" :
    trustPct >= 20 ? "text-[#eab308]" :
    "text-negative";

  return (
    <div className="rounded-xl border border-line bg-base p-5 space-y-4">
      {/* Summary row */}
      <div className="flex flex-wrap items-start gap-4">
        <div>
          <div className="text-[10px] uppercase tracking-wide text-fg-faint">Deployer</div>
          <a
            href={`https://solscan.io/account/${deployer.address}`}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-sm text-fg hover:text-gold transition-colors"
          >
            {deployer.address
              ? `${deployer.address.slice(0, 6)}…${deployer.address.slice(-6)}`
              : "Unknown"}
          </a>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wide text-fg-faint">Prior Launches</div>
          <div className="text-sm font-bold text-fg">{deployer.priorLaunches}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wide text-fg-faint">Dead (7d)</div>
          <div className="text-sm font-bold text-negative">{deployer.deadWithin7d}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wide text-fg-faint">Survivors</div>
          <div className="text-sm font-bold text-positive">{deployer.survivors}</div>
        </div>
        {trustPct !== null && (
          <div>
            <div className="text-[10px] uppercase tracking-wide text-fg-faint">Trust Ratio</div>
            <div className={`text-sm font-bold ${trustColor}`}>{trustPct}%</div>
          </div>
        )}
      </div>

      {/* One-line reason */}
      <p className="text-xs text-fg-soft">{deployer.reason}</p>

      {/* Prior launches list */}
      {launches.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10px] uppercase tracking-wide text-fg-faint">Prior Launches</div>
          <div className="max-h-48 overflow-y-auto space-y-1">
            {launches.map((l, i) => {
              const cfg = CLASSIFICATION_BADGE[l.classification];
              return (
                <div key={i} className="flex items-center justify-between gap-2 rounded-lg border border-line/40 px-3 py-1.5 text-xs">
                  <div className="min-w-0">
                    <span className="font-medium text-fg truncate">
                      {l.name ?? l.symbol ?? l.mint.slice(0, 10) + "…"}
                    </span>
                    {l.symbol && l.name && (
                      <span className="ml-1.5 text-fg-faint">{l.symbol}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone={cfg.tone}>{cfg.label}</Badge>
                    <a
                      href={`https://solscan.io/token/${l.mint}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-fg-faint hover:text-gold"
                    >
                      ↗
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
          {incomplete && (
            <p className="text-[10px] text-fg-faint">History may be incomplete — pagination capped at 100 prior launches.</p>
          )}
        </div>
      )}

      <p className="text-[10px] text-fg-faint">
        Source: Deployer provenance unavailable in CoinGecko-only mode ·{" "}
        <span className="text-fg-faint">Never labels a launch dead without evidence from the survival registry.</span>
      </p>
    </div>
  );
}
