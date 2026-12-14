"use client";

import { SECTOR_COLORS } from "@/lib/sector-mapping";
import { Gauge } from "@/components/ui/Gauge";
import type { SectorWow } from "@/lib/types";
import { fmtCompact, fmtPp } from "@/lib/format";

interface DominantNarrativeCardProps {
  dominantSector: string | null;
  rotationScore: number;
  wow: SectorWow[];
}

export function DominantNarrativeCard({
  dominantSector,
  rotationScore,
  wow,
}: DominantNarrativeCardProps) {
  const dominant = wow.find((w) => w.sector === dominantSector);

  // Rotation score 0–1 → 0–100 for the gauge; > 0.03 is "moderate".
  const gaugeValue = Math.min(100, Math.round(rotationScore * 1000));
  const rotationLabel =
    gaugeValue > 30 ? "High rotation" : gaugeValue > 10 ? "Moderate" : "Low rotation";

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {/* Dominant narrative */}
      <div
        className="rounded-xl border p-4"
        style={{
          borderColor: dominant
            ? (SECTOR_COLORS[dominant.sector] ?? "var(--border)") + "60"
            : "var(--border)",
          background: dominant
            ? (SECTOR_COLORS[dominant.sector] ?? "transparent") + "12"
            : "var(--bg-panel)",
        }}
      >
        <div className="text-[11px] font-medium uppercase tracking-wide text-fg-faint">
          Dominant Narrative
        </div>
        {dominant ? (
          <>
            <div
              className="mt-1.5 flex items-center gap-2 text-xl font-bold"
              style={{ color: SECTOR_COLORS[dominant.sector] ?? "var(--fg)" }}
            >
              <span
                className="h-3 w-3 rounded-full"
                style={{ background: SECTOR_COLORS[dominant.sector] }}
              />
              {dominant.sector}
            </div>
            <div className="mt-2 space-y-0.5 text-xs text-fg-soft">
              <div>
                Share: <span className="font-semibold text-fg">{dominant.dominancePct.toFixed(1)}%</span>
              </div>
              {dominant.shareChange7dPp !== null && (
                <div>
                  7d Δ share:{" "}
                  <span
                    className={
                      dominant.shareChange7dPp >= 0 ? "font-semibold text-positive" : "font-semibold text-negative"
                    }
                  >
                    {dominant.shareChange7dPp >= 0 ? "+" : ""}
                    {fmtPp(dominant.shareChange7dPp)}
                  </span>
                </div>
              )}
              <div>Market cap: {fmtCompact(dominant.marketCap)}</div>
            </div>
          </>
        ) : (
          <div className="mt-2 text-sm text-fg-faint">
            A leading sector is not available in this capture. Current sector allocations are shown below.
          </div>
        )}
      </div>

      {/* Rotation score */}
      <div className="flex items-center gap-5 rounded-xl border border-line bg-panel p-4">
        <Gauge value={gaugeValue} label={`${gaugeValue}`} />
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wide text-fg-faint">
            Rotation Score
          </div>
          <div className="mt-1 text-xl font-bold text-fg">
            {(rotationScore * 100).toFixed(2)}
          </div>
          <div className="mt-0.5 text-xs text-fg-soft">{rotationLabel}</div>
          <div className="mt-1.5 text-[10px] text-fg-faint">
            Σ|Δshare| / 2 · Scale 0–100 · &gt;30 = high
          </div>
        </div>
      </div>
    </div>
  );
}
