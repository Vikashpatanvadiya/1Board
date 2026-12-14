"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ReportCard } from "@/components/modules/ReportCard";
import { LoadingPanel, ErrorPanel } from "@/components/ui/DataState";
import type { ReportData } from "@/lib/analytics/report";

export default function ReportPage() {
  const params = useParams();
  const mint = Array.isArray(params.id) ? params.id[0] : params.id;
  const [report, setReport] = useState<ReportData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!mint) return;
    // POST creates/refreshes the report from the latest token snapshot
    fetch(`/api/token/${mint}/report`, { method: "POST" })
      .then(async (r) => {
        if (!r.ok) {
          const body = await r.json().catch(() => ({}));
          throw new Error(body.message ?? `${r.status}`);
        }
        return r.json() as Promise<ReportData>;
      })
      .then(setReport)
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, [mint]);

  return (
    <div className="space-y-6">
      <div>
        <a href={`/token/${mint}`} className="text-xs text-fg-faint hover:text-gold transition-colors">
          ← Back to terminal
        </a>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Report Card</h1>
        <p className="mt-1 text-sm text-fg-soft">
          Frozen snapshot of the verdict at the time of generation.
          The same URL will always show the same numbers.
        </p>
      </div>

      {loading && <LoadingPanel rows={6} label="Generating report" />}
      {error && (
        <ErrorPanel
          error={new Error(error)}
        />
      )}
      {report && <ReportCard report={report} />}
    </div>
  );
}
