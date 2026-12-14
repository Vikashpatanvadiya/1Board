"use client";

import { useMemo } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useSolBalance } from "./useSolBalance";
import { ConnectButton } from "./ConnectButton";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { fmtCompact, fmtPrice, fmtUnits } from "@/lib/format";
import type { Entity, TreasuryCoinTotals } from "@/lib/types";

/**
 * Puts the connected wallet's SOL position next to the public-company
 * treasuries.
 *
 * The comparison is the point: those companies' break-even prices are public,
 * so a holder can see what spot price each of them needs to get back to even —
 * and how their own stack compares in size. The balance is read from a Solana
 * RPC node; the break-evens come from CoinGecko.
 */
export function WalletPosition({
  entities,
  solTotals,
}: {
  entities: Entity[];
  solTotals: TreasuryCoinTotals | undefined;
}) {
  const { publicKey, connecting } = useWallet();
  const { sol, loading, error } = useSolBalance();

  const spot = solTotals?.price ?? 0;

  // SOL treasuries with a known cost basis, cheapest break-even first.
  const benchmarks = useMemo(
    () =>
      entities
        .flatMap((e) =>
          e.holdings
            .filter((h) => h.coinId === "solana" && h.breakEvenPrice !== null)
            .map((h) => ({
              name: e.name,
              ticker: e.ticker,
              amount: h.amount,
              breakEven: h.breakEvenPrice as number,
            }))
        )
        .sort((a, b) => a.breakEven - b.breakEven),
    [entities]
  );

  const smallerThan = useMemo(
    () => (sol === null ? 0 : benchmarks.filter((b) => b.amount < sol).length),
    [benchmarks, sol]
  );

  if (!publicKey) {
    return (
      <Card>
        <CardTitle right={<Badge tone="info">optional</Badge>}>
          Compare your own SOL position
        </CardTitle>
        <p className="text-sm leading-6 text-fg-soft">
          Connect a Solana wallet to put your SOL stack beside these public
          treasuries — how it ranks by size, and what price each company needs
          to get back to break-even. Balance is read from a Solana RPC node;
          nothing is sent anywhere and no transaction is requested.
        </p>
        <div className="mt-4">
          <ConnectButton />
        </div>
      </Card>
    );
  }

  const value = sol !== null ? sol * spot : null;

  return (
    <Card>
      <CardTitle
        right={
          <span className="font-mono text-xs text-fg-faint">
            {publicKey.toBase58().slice(0, 4)}…{publicKey.toBase58().slice(-4)}
          </span>
        }
      >
        Your SOL Position
      </CardTitle>

      {error ? (
        <div className="rounded-lg border border-[var(--negative-muted)] bg-[var(--negative-muted)] p-3">
          <p className="text-sm text-negative">Could not read your balance.</p>
          <p className="mt-1 text-xs leading-5 text-fg-soft">
            {error}
            <br />
            The default public RPC endpoint rate-limits hard. Set{" "}
            <code className="font-mono">NEXT_PUBLIC_SOLANA_RPC</code> to your own
            provider.
          </p>
        </div>
      ) : loading || connecting || sol === null ? (
        <p className="text-sm text-fg-soft">Reading balance from the chain…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat label="Balance" value={`${fmtUnits(sol, 4)} SOL`} />
            <Stat label="Value at spot" value={value ? fmtCompact(value) : "—"} />
            <Stat
              label="Larger than"
              value={`${smallerThan} / ${benchmarks.length} treasuries`}
            />
          </div>

          {benchmarks.length > 0 && (
            <div className="mt-4">
              <h4 className="mb-2 text-xs font-medium uppercase tracking-wide text-fg-faint">
                What these companies need SOL to reach
              </h4>
              <div className="space-y-1.5">
                {benchmarks.slice(0, 6).map((b) => {
                  const gap = ((b.breakEven - spot) / spot) * 100;
                  return (
                    <div
                      key={`${b.ticker}-${b.breakEven}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-line bg-base px-3 py-2"
                    >
                      <span className="min-w-0 truncate text-sm text-fg-soft">
                        {b.name}
                      </span>
                      <span className="flex shrink-0 items-center gap-3">
                        <span className="tnum font-mono text-xs text-fg-soft">
                          {fmtPrice(b.breakEven)}
                        </span>
                        <Badge tone={gap <= 0 ? "positive" : "negative"}>
                          {gap <= 0
                            ? "above water"
                            : `+${gap.toFixed(0)}% needed`}
                        </Badge>
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-xs leading-5 text-fg-faint">
                Break-even is aggregate cost basis divided by units held, against
                a spot price of {fmtPrice(spot)}. Your balance is read from the
                chain and never leaves your browser.
              </p>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-base p-3">
      <div className="text-[11px] uppercase tracking-wide text-fg-faint">
        {label}
      </div>
      <div className="tnum mt-1 font-mono text-sm font-bold text-fg">{value}</div>
    </div>
  );
}
