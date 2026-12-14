"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/primitives/button";
import { ControlLogo } from "@/components/brand/ControlLogo";
import type { NarrativesPayload } from "@/lib/types";
import { fmtCompact } from "@/lib/format";
export function NarrativeShare({ data }: { data: NarrativesPayload }) {
  const card = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const leaders = [...data.wow]
    .sort((a, b) => b.dominancePct - a.dominancePct)
    .slice(0, 3);
  const text = `Solana sector snapshot · ${data.meta.capturedAt.slice(0, 10)}\n${leaders.map((item) => `${item.sector}: ${item.dominancePct.toFixed(1)}% of the tracked universe`).join("\n")}\nA curated sample, not all of Solana. Data by CoinGecko. Research by Control.`;
  async function image() {
    if (!card.current) return;
    setBusy(true);
    try {
      await document.fonts.ready;
      const { toPng } = await import("html-to-image");
      const url = await toPng(card.current, {
        pixelRatio: 2,
        backgroundColor: "#171614",
      });
      const link = document.createElement("a");
      link.download = `control-sectors-${data.meta.capturedAt.slice(0, 10)}.png`;
      link.href = url;
      link.click();
      setMessage("Snapshot downloaded.");
    } catch {
      setMessage(
        "Image export could not finish. Try copying the summary instead.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Summary copied.");
    } catch {
      setMessage(
        "Clipboard unavailable. Select the visible snapshot text to copy it.",
      );
    }
  }
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-medium">Share the current picture</h2>
        <div className="flex gap-2">
          <Button variant="outline" disabled={busy} onClick={image}>
            {busy ? "Exporting…" : "Download snapshot"}
          </Button>
          <Button variant="ghost" onClick={copy}>
            Copy summary
          </Button>
        </div>
      </div>
      <div ref={card} className="control-card flex flex-col gap-6 p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ControlLogo />
          <p className="control-eyebrow">
            Research edition / {data.meta.capturedAt.slice(0, 10)}
          </p>
        </div>
        <div className="border-y border-line py-6">
          <p className="control-eyebrow">Solana / tracked sector allocation</p>
          <h3 className="mt-3 text-3xl font-medium leading-tight md:text-4xl">
            {leaders[0]
              ? `${leaders[0].sector} holds the largest share.`
              : "A snapshot of the tracked market."}
          </h3>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-fg-soft">
            Where market value sits in Control’s curated token universe. This is
            a captured allocation, not a price forecast.
          </p>
        </div>
        <div className="grid gap-6 sm:grid-cols-3">
          {leaders.map((item) => (
            <div key={item.sector}>
              <p className="text-sm text-fg-soft">{item.sector}</p>
              <p className="mt-2 font-mono text-3xl">
                {item.dominancePct.toFixed(1)}%
              </p>
              <p className="mt-2 text-xs text-fg-faint">
                {fmtCompact(item.marketCap)} reported market cap
              </p>
            </div>
          ))}
        </div>
        <p className="border-t border-line pt-4 text-xs leading-6 text-fg-faint">
          {data.meta.coinsTracked} tokens tracked · Captured{" "}
          {new Date(data.meta.capturedAt).toLocaleString("en-US", {
            timeZone: "UTC",
            timeZoneName: "short",
          })}
          <br />
          Data by CoinGecko · Curated sample, not the entire market · Not
          financial advice
        </p>
      </div>
      {message && (
        <p role="status" className="text-sm text-fg-soft">
          {message}
        </p>
      )}
    </section>
  );
}
