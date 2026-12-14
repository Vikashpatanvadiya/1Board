export function fmtUsd(n: number, decimals = 2): string {
  return (
    "$" +
    n.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );
}

/**
 * Price formatter that adapts to magnitude — long-tail Solana tokens trade at
 * 1e-8, so a fixed 2dp would render most of them as "$0.00".
 */
export function fmtPrice(n: number): string {
  if (!Number.isFinite(n) || n === 0) return "$0.00";
  const abs = Math.abs(n);
  if (abs >= 1) return fmtUsd(n, 2);
  if (abs >= 0.01) return fmtUsd(n, 4);
  if (abs >= 0.000001) return "$" + n.toFixed(8);
  return "$" + n.toExponential(2);
}

export function fmtCompact(n: number): string {
  const sign = n < 0 ? "-" : "";
  const a = Math.abs(n);
  if (a >= 1e12) return sign + "$" + (a / 1e12).toFixed(1) + "T";
  if (a >= 1e9) return sign + "$" + (a / 1e9).toFixed(1) + "B";
  if (a >= 1e6) return sign + "$" + (a / 1e6).toFixed(1) + "M";
  if (a >= 1e3) return sign + "$" + (a / 1e3).toFixed(1) + "K";
  return sign + "$" + a.toFixed(0);
}

export function fmtPct(n: number, decimals = 1): string {
  // Normalize -0 to 0 to prevent "-0.0%" display
  if (!Number.isFinite(n)) return "—";
  // Also normalize values that would render as "-0.0" (e.g. -0.04 at 1dp rounds to 0.0)
  const rounded = parseFloat(n.toFixed(decimals));
  const normalized = Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
  const sign = normalized > 0 ? "+" : "";
  return sign + normalized.toFixed(decimals) + "%";
}

/** Percentage-point change, for share-of-market figures. */
export function fmtPp(n: number): string {
  const sign = n >= 0 ? "+" : "";
  return sign + n.toFixed(2) + "pp";
}

/** Renders a nullable percentage, with an em dash when the value is unknown. */
export function fmtPctOrDash(n: number | null, decimals = 1): string {
  return n === null ? "—" : fmtPct(n, decimals);
}

export function fmtNum(n: number): string {
  return n.toLocaleString("en-US");
}

export function fmtUnits(n: number, decimals = 0): string {
  // A holding under 1 unit must not render as a bare "0".
  if (n !== 0 && Math.abs(n) < 1) {
    return n.toLocaleString("en-US", { maximumFractionDigits: 4 });
  }
  return n.toLocaleString("en-US", { maximumFractionDigits: decimals });
}

export function fmtDate(d: string): string {
  return new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** "4m ago", "3h ago", "2d ago" — for snapshot freshness labels. */
export function fmtAgo(iso: string | null | undefined): string {
  if (!iso) return "never";
  const ms = Date.now() - Date.parse(iso);
  if (!Number.isFinite(ms)) return "unknown";
  const mins = Math.floor(ms / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function fmtDuration(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)}m`;
  if (minutes < 1440) return `${Math.round(minutes / 60)}h`;
  return `${Math.round(minutes / 1440)}d`;
}
