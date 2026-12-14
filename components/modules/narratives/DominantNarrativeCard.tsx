"use client";
import { ArrowUpRight, ChartNoAxesCombined } from "lucide-react";
import { SECTOR_COLORS } from "@/lib/sector-mapping";
import type { SectorWow } from "@/lib/types";
import { fmtCompact, fmtPp } from "@/lib/format";
export function DominantNarrativeCard({
  dominantSector,
  rotationScore,
  wow,
}: {
  dominantSector: string | null;
  rotationScore: number;
  wow: SectorWow[];
}) {
  const ranked = [...wow].sort((a, b) => b.dominancePct - a.dominancePct);
  const leader =
    wow.find((item) => item.sector === dominantSector) ?? ranked[0];
  const hasHistory = wow.some((item) => item.shareChange7dPp !== null);
  const score = Math.max(0, Math.min(100, rotationScore * 100));
  const label =
    score > 30
      ? "High rotation"
      : score > 10
        ? "Moderate rotation"
        : "Low rotation";
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section
        className="control-card flex flex-col gap-5 p-6"
        aria-label="Sector leadership"
      >
        <div className="flex items-center justify-between">
          <p className="control-eyebrow">
            {dominantSector
              ? "Gaining market share"
              : "Largest current allocation"}
          </p>
          <ArrowUpRight aria-hidden="true" className="size-5 text-fg-faint" />
        </div>
        {leader ? (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-3 text-3xl font-medium">
                  <span
                    className="size-3 rounded-full"
                    style={{ background: SECTOR_COLORS[leader.sector] }}
                  />
                  {leader.sector}
                </h2>
                <p className="mt-2 text-sm text-fg-soft">
                  {fmtCompact(leader.marketCap)} tracked market value
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-3xl">
                  {leader.dominancePct.toFixed(1)}
                  <span className="ml-1 text-lg text-fg-faint">%</span>
                </p>
                <p className="mt-1 text-xs text-fg-faint">
                  of the tracked universe
                </p>
              </div>
            </div>
            <div
              className="flex h-2 overflow-hidden rounded-full bg-raised"
              aria-label="Current sector allocation"
            >
              {ranked.map((item) => (
                <span
                  key={item.sector}
                  style={{
                    width: `${Math.max(0, item.dominancePct)}%`,
                    background: SECTOR_COLORS[item.sector],
                  }}
                  title={`${item.sector}: ${item.dominancePct.toFixed(1)}%`}
                />
              ))}
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-4 text-xs">
              <span className="text-fg-faint">7-day share movement</span>
              <span
                className={
                  leader.shareChange7dPp == null
                    ? "text-fg-soft"
                    : leader.shareChange7dPp < 0
                      ? "text-negative"
                      : "text-positive"
                }
              >
                {leader.shareChange7dPp != null
                  ? fmtPp(leader.shareChange7dPp)
                  : "Awaiting a comparable capture"}
              </span>
            </div>
          </>
        ) : (
          <p className="text-sm leading-6 text-fg-soft">
            Sector allocation is not available in this capture.
          </p>
        )}
      </section>
      <section
        className="control-card flex flex-col justify-between gap-5 p-6"
        aria-label="Rotation intensity"
      >
        <div className="flex items-center justify-between">
          <p className="control-eyebrow">Rotation intensity</p>
          <ChartNoAxesCombined
            aria-hidden="true"
            className="size-5 text-fg-faint"
          />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-5xl tracking-tight">
              {hasHistory ? score.toFixed(1) : "—"}
            </span>
            <span className="font-mono text-sm text-fg-faint">/ 100</span>
          </div>
          <p className="text-sm text-fg-soft">
            {hasHistory ? label : "Building the comparison"}
          </p>
        </div>
        <div
          className="grid gap-1"
          aria-hidden="true"
          style={{ gridTemplateColumns: "repeat(20,minmax(0,1fr))" }}
        >
          {Array.from({ length: 20 }, (_, index) => (
            <span
              key={index}
              className={`h-5 rounded-sm ${hasHistory && index < Math.round(score / 5) ? "bg-gold" : "bg-raised"}`}
            />
          ))}
        </div>
        <p className="border-t border-line pt-4 text-xs leading-5 text-fg-faint">
          {hasHistory
            ? "How much sector share shifted in seven days. Larger values mean more rotation, not a stronger market."
            : "A seven-day comparison needs real observations from both dates. Current allocations remain available."}
        </p>
      </section>
    </div>
  );
}
