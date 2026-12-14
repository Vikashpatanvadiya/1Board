"use client";
import { Term } from "@/components/onboarding/Term";
import { glossaryForLabel } from "@/lib/glossary";
import { useState } from "react";
import Link from "next/link";
import { useTokenVerdict } from "@/lib/api-terminal";
import { useTrendingPools } from "@/lib/api";
import { isSolanaAddress } from "@/lib/validation";
import { TokenMarketChart } from "@/components/modules/TokenMarketChart";
import { LiveTrades } from "@/components/modules/LiveTrades";
import { fmtCompact, fmtPrice, fmtPct } from "@/lib/format";

const ASSETS = [
  {
    symbol: "JUP",
    name: "Jupiter",
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  },
  {
    symbol: "SOL",
    name: "Wrapped SOL",
    mint: "So11111111111111111111111111111111111111112",
  },
  {
    symbol: "BONK",
    name: "Bonk",
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  },
];
export default function TokenIndexPage() {
  const [mint, setMint] = useState(ASSETS[0].mint);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const { data: token, error: tokenError, isLoading } = useTokenVerdict(mint);
  const { data: pools } = useTrendingPools();
  const current = token?.mint === mint ? token : undefined;
  function select(value: string) {
    if (!isSolanaAddress(value.trim())) {
      setError("Enter a valid Solana mint address.");
      return;
    }
    setMint(value.trim());
    setInput("");
    setError("");
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-gold">
            02 / Look beneath the price
          </p>
          <h1 className="mt-1 text-2xl font-bold">Token terminal</h1>
        </div>
        <div className="flex gap-4 text-xs text-fg-soft">
          <Link href="/discover" className="hover:text-gold">
            Discover assets ↗
          </Link>
          <Link href="/watchlist" className="hover:text-gold">
            My watchlist ↗
          </Link>
        </div>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          select(input);
        }}
        className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-panel p-3"
      >
        <label
          htmlFor="terminal-mint"
          className="font-mono text-sm text-fg-soft"
        >
          Token address
        </label>
        <Term term="mint">
          <span className="sr-only">What is a mint?</span>
        </Term>
        <input
          id="terminal-mint"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Paste a mint address to load its market"
          spellCheck={false}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent py-2 font-mono text-sm text-fg placeholder:text-fg-faint focus-visible:outline-gold"
        />
        <button className="rounded-md bg-gold px-4 py-2 text-sm font-semibold text-black">
          Load market
        </button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-negative">
          {error}
        </p>
      )}
      <div className="grid items-start gap-4 xl:grid-cols-[190px_minmax(0,1fr)_230px]">
        <aside className="space-y-4">
          <section className="overflow-hidden rounded-xl border border-line bg-panel">
            <h2 className="border-b border-line px-4 py-3 text-xs font-semibold uppercase tracking-widest text-fg-soft">
              Quick markets
            </h2>
            {ASSETS.map((asset) => (
              <button
                key={asset.mint}
                onClick={() => select(asset.mint)}
                aria-pressed={mint === asset.mint}
                className={`flex w-full items-center justify-between border-b border-line/50 px-4 py-4 text-left hover:bg-raised ${mint === asset.mint ? "bg-gold-muted text-gold" : "text-fg-soft"}`}
              >
                <span>
                  <strong className="block font-mono text-sm">
                    {asset.symbol}
                  </strong>
                  <span className="text-xs">{asset.name}</span>
                </span>
                <span>↗</span>
              </button>
            ))}
          </section>
          <section className="rounded-xl border border-line bg-panel p-4">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-fg-soft">
              Research workflow
            </h2>
            <ol className="mt-4 space-y-3 text-xs leading-5 text-fg-soft">
              <li>01 / Load a mint</li>
              <li>02 / Inspect price and trades</li>
              <li>03 / Test position capacity</li>
              <li>04 / Save a daily watch</li>
            </ol>
          </section>
        </aside>
        <section className="min-w-0 space-y-4">
          <div className="rounded-xl border border-line bg-panel p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">
                  {current?.name ??
                    (isLoading ? "Loading market…" : "Market unavailable")}{" "}
                  <span className="font-mono text-sm uppercase text-fg-faint">
                    {current?.symbol}
                  </span>
                </h2>
                <p className="mt-1 break-all font-mono text-[10px] text-fg-faint">
                  {mint}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-2xl font-semibold">
                  {current?.priceUsd != null ? fmtPrice(current.priceUsd) : "—"}
                </p>
                <p
                  className={`text-xs ${(current?.change24h ?? 0) < 0 ? "text-negative" : "text-positive"}`}
                >
                  {current?.change24h != null
                    ? `${fmtPct(current.change24h)} / 24h`
                    : "Change unavailable"}
                </p>
              </div>
            </div>
          </div>
          {tokenError && (
            <p
              role="alert"
              className="rounded-lg border border-negative/30 p-4 text-sm text-negative"
            >
              Market data could not load. Choose another market or try again
              shortly.
            </p>
          )}
          {current ? (
            <TokenMarketChart
              key={mint}
              coinId={current.coinId}
              pool={
                current.bestScreenedPool?.address ??
                current.primaryPoolAddress ??
                null
              }
            />
          ) : (
            <div className="h-96 rounded-xl border border-line bg-panel p-5 text-sm text-fg-faint">
              {isLoading
                ? "Loading CoinGecko market history…"
                : "No chart data available."}
            </div>
          )}
          <LiveTrades key={mint} mint={mint} />
        </section>
        <aside className="space-y-4">
          <section className="rounded-xl border border-line bg-panel p-4">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-fg-soft">
              Market snapshot
            </h2>
            <dl className="mt-4 space-y-4">
              {[
                { label: "Market cap", value: current?.marketCap },
                { label: "24h traded · all venues", value: current?.volume24h },
                {
                  label: "Observed pool reserves",
                  value: current?.liquidityUsd,
                },
                {
                  label: "Screened capacity",
                  value: current?.bestScreenedPool?.screenedCapacityUsd,
                },
              ].map((item) => (
                <div key={item.label}>
                  <dt className="text-xs text-fg-faint">
                    {glossaryForLabel(item.label) ? (
                      <Term term={glossaryForLabel(item.label)!}>
                        {item.label}
                      </Term>
                    ) : (
                      item.label
                    )}
                  </dt>
                  <dd className="mt-1 font-mono text-lg">
                    {item.value != null ? fmtCompact(item.value) : "—"}
                  </dd>
                </div>
              ))}
            </dl>
            <Link
              href={`/token/${mint}`}
              className="mt-5 block rounded-lg bg-gold px-3 py-3 text-center text-sm font-semibold text-black"
            >
              Open Exit Lab →
            </Link>
            <p className="mt-3 text-xs leading-5 text-fg-faint">
              Test a position size against pool reserves and turnover. Screening
              assumptions apply.
            </p>
          </section>
          <section className="rounded-xl border border-line bg-panel p-4">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-fg-soft">
              Active Solana pools
            </h2>
            <div className="mt-3 divide-y divide-line">
              {pools?.pools.slice(0, 5).map((pool) => (
                <a
                  key={pool.address}
                  href={`https://www.geckoterminal.com/solana/pools/${pool.address}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block py-3 text-xs hover:text-gold"
                >
                  <span className="block truncate font-medium">
                    {pool.name} ↗
                  </span>
                  <span className="mt-1 block text-fg-faint">
                    {fmtCompact(pool.volume24h)} / 24h
                  </span>
                </a>
              )) ?? (
                <p className="text-xs text-fg-faint">Loading indexed pools…</p>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
