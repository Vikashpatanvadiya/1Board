"use client";
import { useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/primitives/dialog";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Compass,
  Bookmark,
  PanelTop,
  Activity,
  NotebookPen,
  Repeat2,
  TrendingUp,
  ChartNoAxesCombined,
  Globe2,
  Code2,
  Landmark,
  CalendarDays,
  CircleHelp,
  ArrowUpRight,
  Play,
} from "lucide-react";
import { ControlLogo } from "@/components/brand/ControlLogo";
import { useGuide } from "@/components/onboarding/ProductGuide";
import { Button } from "@/components/primitives/button";
const GROUPS = [
  {
    label: "Workspace",
    items: [
      { href: "/", label: "Overview", icon: LayoutDashboard },
      { href: "/discover", label: "Discover", icon: Compass },
      { href: "/watchlist", label: "Watchlist", icon: Bookmark },
      { href: "/token", label: "Token terminal", icon: PanelTop },
    ],
  },
  {
    label: "Market intelligence",
    items: [
      { href: "/trending", label: "Trending & new", icon: TrendingUp },
      { href: "/movers", label: "Top movers", icon: ChartNoAxesCombined },
      { href: "/market", label: "Market pulse", icon: Globe2 },
      { href: "/narratives", label: "Sector rotation", icon: Repeat2 },
      { href: "/treasury", label: "Company holdings", icon: Landmark },
    ],
  },
  {
    label: "Research & publishing",
    items: [
      { href: "/survival", label: "Pool survival", icon: Activity },
      { href: "/field-note", label: "Field notes", icon: NotebookPen },
      { href: "/news", label: "Crypto News", icon: NotebookPen },
      { href: "/recap", label: "Recap & media", icon: CalendarDays },
      { href: "/embeds", label: "Chart studio", icon: Code2 },
    ],
  },
];
export function Sidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const { startTour, openGlossary } = useGuide();
  const openingGuide = useRef(false);
  useEffect(() => {
    if (open) openingGuide.current = false;
  }, [open]);
  const contents = (mobile: boolean) => (
    <>
      <div className="flex h-20 shrink-0 items-center justify-between px-6">
        <Link href="/" onClick={onClose}>
          <ControlLogo />
        </Link>
      </div>
      <nav className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-5">
        {GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 font-mono text-[10px] uppercase tracking-widest text-fg-faint">
              {group.label}
            </p>
            <div className="flex flex-col gap-1">
              {group.items.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-10 items-center gap-3 rounded-md px-3 text-[13px] transition-colors ${active ? "bg-raised font-medium text-fg" : "text-fg-soft hover:bg-panel hover:text-fg"}`}
                  >
                    <item.icon
                      aria-hidden="true"
                      className={`size-4 ${active ? "text-gold" : "text-fg-faint"}`}
                    />
                    <span className="flex-1">{item.label}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="size-1 rounded-full bg-gold"
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="flex shrink-0 flex-col gap-2 border-t border-line p-4">
        <Button
          variant="outline"
          className="justify-start"
          onClick={() => {
            openingGuide.current = mobile;
            onClose();
            startTour();
          }}
        >
          <Play data-icon="inline-start" />
          Take a tour
          <ArrowUpRight data-icon="inline-end" className="ml-auto" />
        </Button>
        <Button
          variant="ghost"
          className="justify-start"
          onClick={() => {
            openingGuide.current = mobile;
            onClose();
            openGlossary();
          }}
        >
          <CircleHelp data-icon="inline-start" />A guide to the terms
        </Button>
        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noreferrer"
          className="mt-2 flex items-center gap-2 px-2 font-mono text-[10px] text-fg-faint"
        >
          <span className="size-1.5 rounded-full bg-positive" />
          Powered by CoinGecko
          <ArrowUpRight aria-hidden="true" className="ml-auto size-3" />
        </a>
      </div>
    </>
  );
  return (
    <>
      <aside
        aria-label="Main navigation"
        className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-base lg:flex"
      >
        {contents(false)}
      </aside>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!value) onClose();
        }}
      >
        <DialogContent
          id="control-mobile-navigation"
          data-mobile-navigation
          className="left-0 top-0 flex h-dvh w-72 max-w-[calc(100vw_-_40px)] translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-y-0 border-l-0 p-0 sm:rounded-none"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (!openingGuide.current)
              document.getElementById("control-open-navigation")?.focus();
          }}
        >
          <DialogTitle className="sr-only">Control navigation</DialogTitle>
          <DialogDescription className="sr-only">
            Choose a workspace, market view, or research page.
          </DialogDescription>
          {contents(true)}
        </DialogContent>
      </Dialog>
    </>
  );
}
