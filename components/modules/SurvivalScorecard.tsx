"use client";

import type { SurvivalScore } from "@/lib/types/terminal";
import { Methodology } from "@/components/ui/Methodology";

interface Props {
  score: SurvivalScore;
}

function ScoreBar({ label, value, weight, tooltip }: {
  label: string;
  value: number | null;
  weight: number;
  tooltip: string;
}) {
  const pct = value !== null ? Math.round(Math.min(1, Math.max(0, value)) * 100) : null;
  const contribution = pct !== null ? (pct * weight) / 100 : null;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-fg-soft" title={tooltip}>{label}</span>
        <span className="tabular-nums text-fg-faint">
          {pct !== null ? `${pct}%` : "—"}{" "}
          <span className="text-fg-faint/60">({weight}% weight)</span>
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-raised overflow-hidden">
        {pct !== null ? (
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${pct}%`,
              background: pct >= 60 ? "var(--positive)" : pct >= 30 ? "#eab308" : "var(--negative)",
            }}
          />
        ) : (
          <div
            className="h-full w-full rounded-full"
            style={{
              background: "repeating-linear-gradient(90deg, var(--line) 0, var(--line) 4px, transparent 4px, transparent 8px)",
            }}
          />
        )}
      </div>
    </div>
  );
}

export function SurvivalScorecard({ score }: Props) {
  const isAccruing = score.status === "insufficient_data";
  const displayScore = score.score;

  return (
    <div className="rounded-xl border border-line bg-base p-5 space-y-5">
      {/* Big score */}
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wide text-fg-faint">
            Survival Score
          </div>
          {isAccruing ? (
            <div className="mt-1">
              <span className="text-3xl font-bold text-fg-faint">accruing</span>
              {score.reasons[0] && (
                <p className="mt-1 text-xs text-fg-faint">{score.reasons[0]}</p>
              )}
            </div>
          ) : (
            <div className="mt-1 flex items-baseline gap-2">
              <span
                className="text-4xl font-bold tabular-nums"
                style={{
                  color:
                    displayScore! >= 60 ? "var(--positive)" :
                    displayScore! >= 30 ? "#eab308" :
                    "var(--negative)",
                }}
              >
                {displayScore}
              </span>
              <span className="text-sm text-fg-faint">/ 100</span>
            </div>
          )}
        </div>
        <Methodology title="Survival Score formula">
          <div className="space-y-2 font-mono text-[11px]">
            <p>Score = 100 × sum(observed value × weight) / sum(observed weights)</p>
            <p>All inputs are clamped to [0, 1].</p>
            <p>liquidityRetention = currentLiquidity / initialLiquidity</p>
            <p>holderGrowthNorm = min(1, holderCountNow / max(holderCountInitial, 10))</p>
            <p>ageFactor = min(1, ageDays / 30)</p>
            <p>volumeRetention = last7dVolume / first7dVolume</p>
            <p className="mt-2 text-fg-faint">Missing components are excluded, never assigned neutral values. Coverage is shown in the reasons; scores with different coverage are not directly comparable.</p>
            <p className="text-fg-faint">Score is null and status is &quot;insufficient_data&quot; until the pool is at least 24h old.</p>
          </div>
        </Methodology>
      </div>

      {/* Sub-score bars */}
      {!isAccruing && (
        <div className="space-y-3">
          <ScoreBar
            label="Liquidity Retention"
            value={score.liquidityRetention}
            weight={40}
            tooltip="currentLiquidity / initialLiquidity"
          />
          <ScoreBar
            label="Holder Growth"
            value={score.holderGrowthNorm}
            weight={25}
            tooltip="min(1, holderCountNow / max(holderCountInitial, 10))"
          />
          <ScoreBar
            label="Age Factor"
            value={score.ageFactor}
            weight={20}
            tooltip="min(1, ageDays / 30) — older is better, saturates at 30 days"
          />
          <ScoreBar
            label="Volume Retention"
            value={score.volumeRetention}
            weight={15}
            tooltip="last7dVolume / first7dVolume"
          />
        </div>
      )}

      {/* Reasons */}
      {score.reasons.length > 0 && (
        <ul className="space-y-1 text-xs text-fg-soft">
          {score.reasons.map((r, i) => (
            <li key={i} className="flex items-start gap-1.5">
              <span className="mt-0.5 text-fg-faint shrink-0">·</span>
              <span>{r}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
