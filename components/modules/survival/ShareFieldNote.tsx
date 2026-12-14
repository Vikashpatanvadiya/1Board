"use client";

import { useState } from "react";

export function ShareFieldNote({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return <button type="button" className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-base hover:opacity-90" onClick={async () => {
    await navigator.clipboard.writeText(`${text}\n${window.location.href}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }}>{copied ? "Copied with source link" : "Copy finding with source link"}</button>;
}
