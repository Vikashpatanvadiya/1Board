import { Term } from "@/components/onboarding/Term";
import { glossaryForLabel } from "@/lib/glossary";
import { ReactNode } from "react";

interface StatTileProps {
  label: string;
  value: string;
  sub?: ReactNode;
  spark?: ReactNode;
}

export function StatTile({ label, value, sub, spark }: StatTileProps) {
  const term = glossaryForLabel(label);
  return (
    <div className="control-card p-5">
      <div className="text-xs text-fg-soft">
        {term ? (
          <Term term={term}>{label}</Term>
        ) : (
          <span className="inline-flex min-h-10 items-center">{label}</span>
        )}
      </div>
      <div className="mt-1 flex items-end justify-between gap-3">
        <div>
          <div className="tnum font-mono text-3xl font-normal tracking-tight text-fg">
            {value}
          </div>
          {sub && <div className="mt-0.5 text-xs text-fg-soft">{sub}</div>}
        </div>
        {spark && <div className="h-8 w-20">{spark}</div>}
      </div>
    </div>
  );
}
