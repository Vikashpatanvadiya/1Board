"use client";

import type { SurvivalRow } from "@/lib/types";

interface SurvivalHeatmapProps {
  data: SurvivalRow[];
}

function heatColor(pct: number | null): string {
  if (pct === null) return "transparent";
  if (pct >= 80) return "rgba(34, 197, 94, 0.7)";
  if (pct >= 60) return "rgba(34, 197, 94, 0.45)";
  if (pct >= 40) return "rgba(212, 168, 67, 0.5)";
  if (pct >= 20) return "rgba(239, 68, 68, 0.4)";
  return "rgba(239, 68, 68, 0.7)";
}

export function SurvivalHeatmap({ data }: SurvivalHeatmapProps) {
  if (data.length === 0) return null;
  const timeLabels = data[0].rates.map((r) => r.label);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm" style={{ minWidth: 500 }}>
        <thead>
          <tr>
            <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-fg-faint">
              Launchpad
            </th>
            {timeLabels.map((label) => (
              <th
                key={label}
                className="px-3 py-2 text-center text-xs font-medium uppercase tracking-wide text-fg-faint"
              >
                {label}
              </th>
            ))}
            <th className="px-3 py-2 text-right text-xs font-medium uppercase tracking-wide text-fg-faint">
              Tokens
            </th>
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.launchpad} className="border-t border-line/50">
              <td className="whitespace-nowrap px-3 py-2.5 font-medium text-fg">
                {row.launchpadLabel}
              </td>
              {row.rates.map((rate) => (
                <td key={rate.label} className="px-3 py-2.5 text-center">
                  {rate.pct === null ? (
                    <span
                      className="text-xs text-fg-faint"
                      title="No sampled pool has reached this age yet"
                    >
                      accruing
                    </span>
                  ) : (
                    <span
                      className="tnum inline-block rounded-md px-2.5 py-1 text-xs font-semibold text-white"
                      style={{ backgroundColor: heatColor(rate.pct) }}
                      title={`${rate.pct}% of ${rate.sampleSize} pools still above the liquidity floor`}
                    >
                      {rate.pct}%
                      <span className="ml-1 font-normal opacity-70">
                        n={rate.sampleSize}
                      </span>
                    </span>
                  )}
                </td>
              ))}
              <td className="tnum px-3 py-2.5 text-right font-mono text-xs text-fg-soft">
                {row.totalTokens.toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
