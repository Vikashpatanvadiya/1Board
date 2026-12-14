"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardTitle } from "@/components/ui/Card";

const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const EXAMPLE_MINTS = [
  { label: "SOL (Wrapped)", mint: "So11111111111111111111111111111111111111112", desc: "Wrapped SOL — the reference asset" },
  { label: "BONK", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", desc: "Meme token" },
  { label: "JUP", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", desc: "Jupiter exchange token" },
  { label: "JTO (Jito)", mint: "jtojtomepa8b1ck1ztp6f1DZz1J6yQwM2f3mgFwDzSw", desc: "Jito governance token" },
];

export default function TokenIndexPage() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function go(mint: string) {
    if (!MINT_RE.test(mint.trim())) {
      setError("That does not look like a Solana mint address.");
      return;
    }
    router.push(`/token/${mint.trim()}`);
  }

  return (
    <div className="space-y-8 max-w-2xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Token Terminal</h1>
        <p className="mt-2 text-sm text-fg-soft">
          Paste any Solana mint address to get a deterministic verdict on
          whether its liquidity is real, who holds it, and whether the deployer
          has a track record. You can also use the search bar in the header on any page.
        </p>
      </div>

      {/* Search input */}
      <Card>
        <CardTitle>Paste a mint address</CardTitle>
        <div className="flex gap-2">
          <input
            type="text"
            value={value}
            onChange={(e) => { setValue(e.target.value); setError(null); }}
            onKeyDown={(e) => { if (e.key === "Enter") go(value); }}
            placeholder="e.g. DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"
            className={
              "flex-1 rounded-lg border bg-base px-3 py-2 text-sm text-fg placeholder-fg-faint outline-none transition-colors " +
              (error ? "border-negative" : "border-line focus:border-line-strong")
            }
            autoFocus
            spellCheck={false}
            autoComplete="off"
          />
          <button
            onClick={() => go(value)}
            className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-black hover:opacity-90 transition-opacity"
          >
            Analyze →
          </button>
        </div>
        {error && <p className="mt-2 text-xs text-negative">{error}</p>}
      </Card>

      {/* Example tokens */}
      <div>
        <h2 className="text-sm font-semibold text-fg mb-3">Or try an example</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {EXAMPLE_MINTS.map(({ label, mint, desc }) => (
            <button
              key={mint}
              onClick={() => go(mint)}
              className="rounded-xl border border-line bg-panel p-4 text-left hover:border-line-strong hover:bg-raised transition-colors"
            >
              <div className="text-sm font-semibold text-fg">{label}</div>
              <div className="mt-0.5 text-xs text-fg-faint">{desc}</div>
              <div className="mt-2 font-mono text-[10px] text-fg-faint truncate">{mint}</div>
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-fg-faint">
        The terminal fetches live data from CoinGecko and Helius on first load.
        Results are cached for 15 minutes. Every score is deterministic — same input, same output.
      </p>
    </div>
  );
}
