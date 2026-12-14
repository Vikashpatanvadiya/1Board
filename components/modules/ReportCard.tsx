"use client";

import { useRef } from "react";
import { VerdictChip } from "@/components/modules/VerdictChip";
import { fmtCompact, fmtAgo } from "@/lib/format";
import type { ReportData } from "@/lib/analytics/report";

interface Props {
  report: ReportData;
  onDownload?: () => void;
}

function fmtPct(n: number | null): string {
  if (n === null) return "—";
  return `${Math.round(n * 100)}%`;
}
function fmtScore(n: number | null): string {
  return n !== null ? `${n}/100` : "accruing";
}

export function ReportCard({ report, onDownload }: Props) {
  const v = report.verdict;
  const cardRef = useRef<HTMLDivElement>(null);

  async function downloadPng() {
    if (!cardRef.current) return;
    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(cardRef.current, { width: 1200, pixelRatio: 2 });
      const a = document.createElement("a");
      a.download = `${v.symbol ?? v.mint.slice(0, 8)}-report.png`;
      a.href = dataUrl;
      a.click();
      onDownload?.();
    } catch (e) {
      console.error("PNG export failed:", e);
      alert("PNG download failed. Check the browser console for details.");
    }
  }

  return (
    <div className="space-y-4">
      {/* Action buttons — outside the exportable card */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={downloadPng}
          className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-fg-soft hover:bg-raised hover:text-fg transition-colors"
        >
          ⬇ Download PNG
        </button>
        <CopyThreadButton xThread={report.xThread} />
        <CopyLinkButton mint={v.mint} />
      </div>

      {/* The card — this is what gets exported */}
      <div
        ref={cardRef}
        className="rounded-2xl border border-line bg-panel p-7 space-y-5"
        style={{ fontFamily: "var(--font-sans, sans-serif)", maxWidth: 720 }}
      >
        {/* Header */}
        <div className="flex items-start gap-4">
          {v.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={v.logoUrl} alt="" className="h-12 w-12 rounded-full shrink-0" />
          ) : (
            <div className="h-12 w-12 rounded-full bg-raised shrink-0 flex items-center justify-center text-fg-faint font-bold">
              {v.symbol?.slice(0, 2) ?? "?"}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-fg">{v.name ?? "Unknown"}</h2>
              {v.symbol && <span className="font-mono text-sm text-fg-faint">${v.symbol}</span>}
              <VerdictChip verdict={v.verdict} size="lg" />
            </div>
            <p className="mt-1 text-sm text-fg-soft">{v.headline}</p>
          </div>
        </div>

        {/* Mint */}
        <div className="rounded-lg bg-raised px-3 py-2 font-mono text-xs text-fg-faint break-all">
          {v.mint}
        </div>

        {/* Score grid */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <ScoreTile label="Survival Score" value={fmtScore(v.survival.score)} />
          <ScoreTile
            label="Liq. Retention"
            value={fmtPct(v.survival.liquidityRetention)}
            positive={v.survival.liquidityRetention !== null && v.survival.liquidityRetention >= 0.5}
          />
          <ScoreTile
            label="Top 10 Wallets"
            value={v.concentration.top10Pct !== null ? fmtPct(v.concentration.top10Pct) : "—"}
            negative={v.concentration.top10Pct !== null && v.concentration.top10Pct > 0.5}
          />
          <ScoreTile label="Sector" value={v.sector ?? "—"} />
        </div>

        {/* Key reasons */}
        <div>
          <div className="text-[11px] uppercase tracking-wide text-fg-faint mb-2">Key Findings</div>
          <ul className="space-y-1.5 text-sm text-fg-soft">
            {[...v.survival.reasons, v.deployer.reason].filter(Boolean).slice(0, 4).map((r, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-gold shrink-0">·</span>
                {r}
              </li>
            ))}
          </ul>
        </div>

        {/* Deployer */}
        {v.deployer.status !== "unknown" && (
          <div className="rounded-lg border border-line bg-base p-3 text-xs text-fg-soft">
            <span className="font-semibold text-fg">Deployer: </span>
            {v.deployer.reason}
          </div>
        )}

        {/* Footer */}
        <div className="border-t border-line pt-4 flex items-center justify-between text-[10px] text-fg-faint">
          <span>Generated {fmtAgo(report.generatedAt)}</span>
          <span>
            Powered by{" "}
            <a href="https://www.coingecko.com/en/api" className="text-gold hover:underline" target="_blank" rel="noreferrer">
              CoinGecko
            </a>
            {" "}· Not financial advice · Deterministic score from public data
          </span>
        </div>
      </div>
    </div>
  );
}

function ScoreTile({ label, value, positive, negative }: {
  label: string; value: string; positive?: boolean; negative?: boolean;
}) {
  const color = positive ? "text-positive" : negative ? "text-negative" : "text-fg";
  return (
    <div className="rounded-xl border border-line bg-base p-3 text-center">
      <div className="text-[10px] uppercase tracking-wide text-fg-faint">{label}</div>
      <div className={`mt-1 text-base font-bold tabular-nums ${color}`}>{value}</div>
    </div>
  );
}

function CopyThreadButton({ xThread }: { xThread: string[] }) {
  function copy() {
    navigator.clipboard.writeText(xThread.join("\n\n---\n\n")).catch(() => {});
  }
  return (
    <button onClick={copy} className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-fg-soft hover:bg-raised hover:text-fg transition-colors">
      𝕏 Copy thread
    </button>
  );
}

function CopyLinkButton({ mint }: { mint: string }) {
  function copy() {
    const url = `${typeof window !== "undefined" ? window.location.origin : ""}/token/${mint}`;
    navigator.clipboard.writeText(url).catch(() => {});
  }
  return (
    <button onClick={copy} className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-fg-soft hover:bg-raised hover:text-fg transition-colors">
      🔗 Copy link
    </button>
  );
}
