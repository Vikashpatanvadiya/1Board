import type { CheckpointLabel, SurvivalRow } from "@/lib/types";

const CHECKPOINTS: CheckpointLabel[] = ["7d", "24h", "6h", "1h", "30d"];

export function ActivityComparison({ rows, floor, volumeFloor }: { rows: SurvivalRow[]; floor: number; volumeFloor: number }) {
  const checkpoint = CHECKPOINTS.find((label) => rows.some((row) => row.rates.some((rate) => rate.label === label && rate.sampleSize > 0)));
  if (!checkpoint) return <p className="text-sm text-fg-soft">No checkpoint has a valid observation yet. The comparison will appear as cohorts mature.</p>;

  const comparable = rows.map((row) => ({ row, rate: row.rates.find((rate) => rate.label === checkpoint) }))
    .filter(({ rate }) => rate && rate.sampleSize >= 5 && rate.pct !== null && rate.activePct !== null);

  return <div className="space-y-5">
    <p className="text-sm leading-6 text-fg-soft">At {checkpoint}, compare pools retaining at least ${floor.toLocaleString()} in reserves with pools trading at least ${volumeFloor.toLocaleString()} over 24 hours. Each pair uses the same observed sample.</p>
    <div className="flex flex-wrap gap-5 text-xs"><span className="flex items-center gap-2 text-fg-soft"><span className="h-2.5 w-2.5 rounded-full bg-gold" /> Liquidity retained</span><span className="flex items-center gap-2 text-fg-soft"><span className="h-2.5 w-2.5 rounded-full bg-positive" /> Still trading</span></div>
    {comparable.length ? comparable.map(({ row, rate }) => <div key={row.launchpad}>
      <div className="mb-2 flex justify-between gap-3 text-sm"><span className="font-medium text-fg">{row.launchpadLabel}</span><span className="font-mono text-xs text-fg-faint">n={rate!.sampleSize}</span></div>
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-xs font-mono text-fg-soft">
        <div className="h-2.5 rounded-full bg-raised"><div className="h-full rounded-full bg-gold" style={{ width: `${rate!.pct}%` }} /></div><span>{rate!.pct}%</span>
        <div className="h-2.5 rounded-full bg-raised"><div className="h-full rounded-full bg-positive" style={{ width: `${rate!.activePct}%` }} /></div><span>{rate!.activePct}%</span>
      </div>
    </div>) : <p className="text-sm text-fg-soft">No launchpad has five observed pools at this checkpoint yet.</p>}
    <p className="text-xs leading-5 text-fg-faint">These are independent rates, not the percentage satisfying both conditions. The checkpoint only includes observations after its target age and within 25% of it.</p>
  </div>;
}
