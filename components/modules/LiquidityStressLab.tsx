"use client";

import { useState } from "react";
import type { TokenVerdict } from "@/lib/types/terminal";
import { simulateLiquidityStress, type StressScenario } from "@/lib/analytics/liquidity-stress";
import { Card } from "@/components/ui/Card";

const SHOCKS = [0, 25, 50, 75, 100];
const usd = (value: number) => value > 0 && value < 1 ? "<$1" : `$${Math.floor(value).toLocaleString()}`;

export function LiquidityStressLab({ token, amountUsd }: { token: TokenVerdict; amountUsd: number }) {
  const [scenario, setScenario] = useState<StressScenario>({ reserveDropPct: 50, volumeDropPct: 50, excludedDex: null });
  // Older saved readings contain only the top five plus the selected venue.
  const pools = token.exitPools ?? [...(token.poolCapacity ?? []), ...(token.bestScreenedPool ? [token.bestScreenedPool] : [])];
  const fullCoverage = token.exitPools !== undefined && token.poolCoverage?.complete === true;
  const validAmount = Number.isFinite(amountUsd) && amountUsd > 0;
  const result = validAmount ? simulateLiquidityStress(pools, amountUsd, scenario) : null;
  const dexes = Array.from(new Set(pools.flatMap(pool => pool.dex ? [pool.dex] : []))).sort();
  const update = (patch: Partial<StressScenario>) => setScenario(current => ({ ...current, ...patch }));

  function download() {
    if (!result) return;
    const blob = new Blob([JSON.stringify({ version: 1, mint: token.mint, snapshotAt: token.generatedAt, exportedAt: new Date().toISOString(), source: "CoinGecko", coverage: fullCoverage ? "indexed pool sample" : "partial saved pool sample", amountUsd, scenario, assumptions: { reserveFraction: 0.02, volumeFraction: 0.25, executionQuote: false }, inputs: pools, result }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = `1board-stress-${token.mint}.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <Card>
    <p className="text-xs font-semibold uppercase tracking-widest text-gold">Liquidity Stress Lab</p>
    <h3 className="mt-2 text-2xl font-bold">What breaks your exit screen?</h3>
    <p className="mt-2 text-sm leading-6 text-fg-soft">Apply a hypothetical shock to the captured pools. Watch capacity change and discover whether another venue still passes for your position.</p>
    <p className="mt-2 text-xs text-fg-faint">{fullCoverage ? "Indexed pool sample" : "Partial pool sample — coverage incomplete or unverified"} · captured {new Date(token.generatedAt).toLocaleString("en-US", { timeZone: "UTC", timeZoneName: "short" })}{token.stale ? " · stale" : ""}. Scenarios are assumptions, not forecasts.</p>

    <div className="mt-5 flex flex-wrap gap-2">
      {[{ label: "As captured", reserveDropPct: 0, volumeDropPct: 0 }, { label: "Half the liquidity", reserveDropPct: 50, volumeDropPct: 0 }, { label: "Trading dries up", reserveDropPct: 25, volumeDropPct: 90 }].map(preset => <button key={preset.label} type="button" onClick={() => update({ reserveDropPct: preset.reserveDropPct, volumeDropPct: preset.volumeDropPct, excludedDex: null })} className="rounded-lg border border-line px-3 py-2 text-xs text-fg-soft hover:border-gold">{preset.label}</button>)}
    </div>
    <div className="mt-5 grid gap-5 md:grid-cols-3">
      <label className="text-sm text-fg-soft">Reserves withdrawn: <strong className="text-fg">{scenario.reserveDropPct}%</strong><input aria-label="Reserves withdrawn" type="range" min="0" max="100" step="5" value={scenario.reserveDropPct} onChange={event => update({ reserveDropPct: Number(event.target.value) })} className="mt-3 block w-full accent-[#d4af37]" /></label>
      <label className="text-sm text-fg-soft">Turnover decline: <strong className="text-fg">{scenario.volumeDropPct}%</strong><input aria-label="Turnover decline" type="range" min="0" max="100" step="5" value={scenario.volumeDropPct} onChange={event => update({ volumeDropPct: Number(event.target.value) })} className="mt-3 block w-full accent-[#d4af37]" /></label>
      <label className="text-sm text-fg-soft">Remove a DEX<select aria-label="Remove a DEX" value={scenario.excludedDex ?? ""} onChange={event => update({ excludedDex: event.target.value || null })} className="mt-2 block w-full rounded-lg border border-line bg-raised p-2 text-fg"><option value="">All venues available</option>{dexes.map(dex => <option key={dex} value={dex}>{dex}</option>)}</select></label>
    </div>

    {!result ? <p className="mt-5 text-sm text-gold">Enter a valid position size above.</p> : result.knownPools === 0 ? <p className="mt-5 text-sm text-gold">No complete pool readings are available for this simulation.</p> : <>
      <div className="mt-6 grid gap-3 sm:grid-cols-3" aria-live="polite">
        <div className="rounded-lg bg-raised p-4"><p className="text-xs text-fg-faint">Best remaining screened capacity</p><p className="mt-2 font-mono text-2xl">{usd(result.capacityUsd)}</p><p className="mt-1 text-xs text-fg-faint">{result.capacityLossPct === null ? "No baseline trading capacity" : `${result.capacityLossPct.toFixed(1)}% below captured baseline`}</p></div>
        <div className="rounded-lg bg-raised p-4"><p className="text-xs text-fg-faint">Your position after the shock</p><p className={`mt-2 text-xl font-semibold ${result.passes ? "text-positive" : "text-negative"}`}>{result.passes ? "Still within thresholds" : "Exceeds remaining capacity"}</p><p className="mt-1 text-xs text-fg-faint">{result.passingPools} individual pools pass</p></div>
        <div className="rounded-lg bg-raised p-4"><p className="text-xs text-fg-faint">Venue after the shock</p><p className="mt-2 text-xl font-semibold">{result.best?.dex ?? (result.best ? "Unknown DEX" : "None with capacity")}</p>{result.best && <a className="mt-1 block font-mono text-xs text-gold hover:underline" target="_blank" rel="noreferrer" href={`https://www.geckoterminal.com/solana/pools/${result.best.address}`}>{result.best.address.slice(0, 6)}…{result.best.address.slice(-4)} ↗</a>}<p className="mt-1 text-xs text-fg-faint">{result.best && result.baseline?.address !== result.best.address ? "Selected pool changes under this shock" : "Same selection as the baseline"}</p></div>
      </div>
      <p className="mt-4 text-sm leading-6 text-fg-soft">{result.reserveDropLimitPct === null ? "Your position already exceeds the baseline thresholds, or there is no baseline capacity." : `At the baseline venue, this position reaches a screening boundary after a ${result.reserveDropLimitPct.toFixed(1)}% reserve drop or a ${result.volumeDropLimitPct!.toFixed(1)}% turnover decline, changing one input at a time.`}</p>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[390px] border-separate border-spacing-1 text-center text-xs">
          <caption className="mb-3 text-left text-sm font-semibold">Position resilience map · click a scenario</caption>
          <thead><tr><th className="p-2 text-left text-fg-faint">Reserve drop ↓<br />Turnover drop →</th>{SHOCKS.map(drop => <th key={drop} scope="col" className="text-fg-soft">{drop}%</th>)}</tr></thead>
          <tbody>{SHOCKS.map(reserveDrop => <tr key={reserveDrop}><th scope="row" className="text-fg-soft">{reserveDrop}%</th>{SHOCKS.map(volumeDrop => {
            const cell = simulateLiquidityStress(pools, amountUsd, { reserveDropPct: reserveDrop, volumeDropPct: volumeDrop, excludedDex: scenario.excludedDex });
            const selected = scenario.reserveDropPct === reserveDrop && scenario.volumeDropPct === volumeDrop;
            return <td key={volumeDrop}><button type="button" aria-pressed={selected} aria-label={`${reserveDrop}% reserve drop, ${volumeDrop}% turnover decline: ${cell.passes ? "passes" : "exceeds capacity"}, ${usd(cell.capacityUsd)} capacity`} onClick={() => update({ reserveDropPct: reserveDrop, volumeDropPct: volumeDrop })} className={`w-full rounded-md border p-3 ${selected ? "border-gold" : "border-transparent"} ${cell.passes ? "bg-positive/15 text-positive" : "bg-negative/15 text-negative"}`}><span className="block font-semibold">{cell.passes ? "Pass" : "Over"}</span><span className="mt-1 block font-mono">{usd(cell.capacityUsd)}</span></button></td>;
          })}</tr>)}</tbody>
        </table>
      </div>
      <p className="mt-3 text-xs leading-5 text-fg-faint">{result.knownPools} complete readings; {result.unknownPools} excluded for missing data; {result.excludedPools} removed by the DEX scenario. A passing cell means one observed pool meets both screening thresholds. Pool capacity is never added across venues.</p>
      <button type="button" onClick={download} className="mt-4 rounded-lg border border-gold/50 px-4 py-2 text-sm font-semibold text-gold hover:bg-gold-muted">Download scenario evidence</button>
    </>}
    <p className="mt-4 text-xs leading-5 text-fg-faint">Model: capacity = min(2% × remaining reserves, 25% × remaining 24h turnover). Shocks apply equally to every available pool. No price path, execution, correlations, fees, or routed fills are simulated. Data by CoinGecko.</p>
  </Card>;
}
