"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

interface OnChainProofBadgeProps {
  memoTxid: string | null;
  week: string;
}

export function OnChainProofBadge({ memoTxid, week }: OnChainProofBadgeProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={
          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors " +
          (memoTxid
            ? "border-positive/40 bg-positive/10 text-positive hover:bg-positive/20"
            : "border-line bg-raised text-fg-faint hover:bg-panel")
        }
      >
        <span className="text-[10px]">🧾</span>
        {memoTxid ? "On-chain proof" : "Not yet anchored"}
      </button>

      {open && (
        <>
          {/* backdrop */}
          <div
            className="fixed inset-0 z-40 bg-black/60"
            onClick={() => setOpen(false)}
          />
          {/* modal */}
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl border border-line bg-panel p-6 shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-semibold text-fg">
                  On-chain Verification
                </h3>
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  Close
                </Button>
              </div>

              <div className="space-y-4 text-sm text-fg-soft">
                <div>
                  <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-fg-faint">
                    ISO Week
                  </div>
                  <code className="font-mono text-fg">{week}</code>
                </div>

                {memoTxid ? (
                  <>
                    <div>
                      <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-fg-faint">
                        Memo Transaction
                      </div>
                      <code className="break-all font-mono text-xs text-fg-soft">
                        {memoTxid}
                      </code>
                    </div>
                    <a
                      href={`https://solscan.io/tx/${memoTxid}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-gold hover:underline"
                    >
                      View on Solscan →
                    </a>
                    <div className="rounded-lg border border-line bg-base p-3 text-xs text-fg-faint">
                      <p>
                        Each Sunday the collector hashes{" "}
                        <code className="font-mono">SHA256(note + sorted_stats_json)</code>{" "}
                        and writes the result to the Solana Memo program. Any
                        external party can re-compute the hash from the data
                        returned by{" "}
                        <code className="font-mono">/api/narratives/verify/{week}</code>{" "}
                        and confirm it matches the on-chain payload.
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="rounded-lg border border-line bg-base p-3 text-xs text-fg-faint">
                    <p>
                      No Memo transaction has been submitted for this week yet.
                      Set{" "}
                      <code className="font-mono">SOLANA_MEMO_PAYER_SECRET_KEY</code>{" "}
                      in your environment to enable on-chain anchoring.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
