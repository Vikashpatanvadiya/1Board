"use client";

import { useState } from "react";

interface Props {
  title?: string;
  children: React.ReactNode;
}

/** Opens an inline modal with the methodology text. */
export function Methodology({ title = "How we compute this", children }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="text-[10px] text-fg-faint underline underline-offset-2 hover:text-gold transition-colors"
      >
        How we compute this
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/60"
            onClick={() => setOpen(false)}
          />
          <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border border-line bg-panel p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-fg">{title}</h3>
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg border border-line px-2 py-1 text-xs text-fg-soft hover:bg-raised"
              >
                Close
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto text-xs leading-6 text-fg-soft">
              {children}
            </div>
          </div>
        </>
      )}
    </>
  );
}
