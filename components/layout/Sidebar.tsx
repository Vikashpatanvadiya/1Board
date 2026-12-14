"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/discover", label: "Solana Discovery", icon: "M11 3a8 8 0 1 0 0 16a8 8 0 0 0 0-16m6 14l4 4", badge: "NEW" },
  { href: "/watchlist", label: "Daily Watchlist", icon: "M12 3v3m0 12v3M3 12h3m12 0h3M7 7l10 10M7 17L17 7", badge: "NEW" },
  { href: "/", label: "Overview", icon: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" },
  { href: "/token", label: "Token Terminal", icon: "M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2v-4M9 21H5a2 2 0 0 1-2-2v-4m0 0h18", badge: "NEW" },
  { href: "/survival", label: "Launchpad Survival", icon: "M2 12h4l3-8 4 16 3-8h6" },
  { href: "/field-note", label: "Field Note", icon: "M4 4h16v16H4zM8 9h8M8 13h8M8 17h5", badge: "NEW" },
  { href: "/narratives", label: "Narrative Rotation", icon: "M4 7h13l-3-3M20 17H7l3 3" },
  { href: "/trending", label: "Trending & New", icon: "M13 2L3 14h9l-1 8 10-12h-9l1-8z", badge: "PRO" },
  { href: "/movers", label: "Top Movers", icon: "M12 2l3 7h7l-5.5 4 2 7L12 16l-6.5 4 2-7L2 9h7z", badge: "PRO" },
  { href: "/market", label: "Market Intel", icon: "M22 12h-4l-3 9L9 3l-3 9H2", badge: "PRO" },
  { href: "/embeds", label: "Chart Embeds", icon: "M8 6l-5 6 5 6M16 6l5 6-5 6" },
  { href: "/treasury", label: "Treasury Risk", icon: "M3 9l9-6 9 6M4 9v10M20 9v10M8 13v4M12 13v4M16 13v4" },
  { href: "/recap", label: "Daily Recap", icon: "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4" },
];

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={onClose} />
      )}
      <aside
        className={
          "fixed inset-y-0 left-0 z-50 w-60 border-r border-line bg-panel transition-transform lg:static lg:translate-x-0 " +
          (open ? "translate-x-0" : "-translate-x-full")
        }
      >
        <div className="flex h-16 items-center gap-2 border-b border-line px-5">
          <div className="h-7 w-7 rounded-lg bg-gold" />
          <div>
            <div className="text-sm font-bold leading-4">Solana</div>
            <div className="text-[11px] text-fg-faint">Dashboard</div>
          </div>
        </div>

        <nav className="space-y-1 p-3">
          {NAV.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors " +
                  (active
                    ? "bg-gold-muted text-gold"
                    : "text-fg-soft hover:bg-raised hover:text-fg")
                }
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d={item.icon} />
                </svg>
                <span className="flex-1">{item.label}</span>
                {"badge" in item && item.badge && (
                  <span className="rounded px-1.5 py-0.5 text-[9px] font-bold tracking-wide bg-[var(--accent-gold-muted)] text-gold">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="absolute bottom-0 w-full border-t border-line p-4 text-[11px] text-fg-faint">
          Pro plan · CoinGecko API
        </div>
      </aside>
    </>
  );
}
