"use client";
import { showLandingPreview } from "@/lib/landing-preview";
import { createContext, useContext, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Search,
  ScanLine,
  Bookmark,
  Check,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/primitives/dialog";
import { Button } from "@/components/primitives/button";
import { Progress } from "@/components/primitives/progress";
import { TooltipProvider } from "@/components/primitives/tooltip";
import { GLOSSARY } from "@/lib/glossary";
import { ControlLogo } from "@/components/brand/ControlLogo";

const STEPS = [
  {
    title: "Find a market worth understanding.",
    short: "Discover",
    icon: Compass,
    route: "/discover",
    action: "Open Discovery",
    description:
      "Start with a curated screen of smaller Solana tokens. Compare price, market value, and daily trading activity in one place.",
    checks: [
      "Choose “Start here” if you are new.",
      "Compare reported activity, not just price changes.",
      "Open an asset to see where it trades.",
    ],
    note: "A token is a digital asset. Solana is the network it lives on. You can research here without connecting a wallet.",
  },
  {
    title: "See what is behind the price.",
    short: "Inspect",
    icon: Search,
    route: "/token",
    action: "Open the terminal",
    description:
      "Look at price history, recent trades, and the reserves in indexed trading pools. Use a token’s unique mint address to identify it.",
    checks: [
      "Switch between a simple price line and candles.",
      "Check whether trades are still happening.",
      "Compare price and activity across the available pools.",
    ],
    note: "A rising price alone does not tell you whether a market is easy to trade. Missing data is shown as unknown.",
  },
  {
    title: "Put your position in context.",
    short: "Test",
    icon: ScanLine,
    route: "/token/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    action: "Try a position screen",
    description:
      "Enter a dollar amount in Exit Lab. Control compares it with reported pool reserves and daily trading volume to show where it may be too large.",
    checks: [
      "Enter the position size you want to research.",
      "See which indexed pool has the strongest capacity screen.",
      "Open the method to understand the assumptions.",
    ],
    note: "This is a research screen. It does not execute a trade, quote a route, or guarantee the price you would receive.",
  },
  {
    title: "Come back to what changed.",
    short: "Watch",
    icon: Bookmark,
    route: "/watchlist",
    action: "Open your watchlist",
    description:
      "Save a token and position size in this browser. Your watchlist compares new readings with earlier ones while the page is open.",
    checks: [
      "Save a token from Exit Lab or your watchlist.",
      "Watch for capacity declines and pool changes.",
      "Recheck the source time before acting.",
    ],
    note: "Watches stay in this browser. They are not synced to an account and do not send alerts after you close the page.",
  },
];
const GuideContext = createContext({
  startTour: () => {},
  openGlossary: () => {},
});
export const useGuide = () => useContext(GuideContext);

export function ProductGuide({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<"tour" | "glossary" | null>(null);
  const [step, setStep] = useState(0);
  const [query, setQuery] = useState("");
  const returnFocus = useRef<HTMLElement | null>(null);
  const router = useRouter();
  function open(next: "tour" | "glossary") {
    returnFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setStep(0);
    setQuery("");
    setMode(next);
  }
  function complete() {
    setMode(null);
  }
  const current = STEPS[step];
  const Icon = current.icon;
  const entries = Object.values(GLOSSARY).filter((entry) =>
    `${entry.label} ${entry.definition}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <GuideContext.Provider
      value={{
        startTour: () => open("tour"),
        openGlossary: () => open("glossary"),
      }}
    >
      <TooltipProvider delayDuration={250}>
        {children}
        <Dialog
          open={mode !== null}
          onOpenChange={(value) => {
            if (!value) complete();
          }}
        >
          <DialogContent
            className="max-h-[90dvh] w-[calc(100%_-_24px)] max-w-2xl overflow-y-auto rounded-xl p-6 sm:p-8"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              const target = returnFocus.current?.closest(
                "[data-mobile-navigation]",
              )
                ? document.getElementById("control-open-navigation")
                : returnFocus.current;
              target?.focus();
            }}
          >
            <DialogHeader>
              <div className="mb-5">
                <ControlLogo />
              </div>
              <p className="control-eyebrow">
                {mode === "tour"
                  ? `A quick introduction · ${step + 1} of ${STEPS.length}`
                  : "The plain-language guide"}
              </p>
              <DialogTitle className="pr-6 text-2xl leading-tight">
                {mode === "tour"
                  ? current.title
                  : "A little clarity goes a long way."}
              </DialogTitle>
              <DialogDescription className="pt-2 text-sm leading-6">
                {mode === "tour"
                  ? current.description
                  : "Understand the words behind the numbers. Hover, focus, or tap an info label anywhere in Control for a quick explanation."}
              </DialogDescription>
            </DialogHeader>
            {mode === "tour" ? (
              <>
                <ol
                  aria-label="Research workflow"
                  className="my-3 grid grid-cols-4 gap-2"
                >
                  {STEPS.map((item, index) => (
                    <li key={item.short}>
                      <button
                        onClick={() => setStep(index)}
                        aria-current={index === step ? "step" : undefined}
                        className={`flex min-h-16 w-full flex-col items-center justify-center gap-2 rounded-lg border text-xs ${index === step ? "border-gold bg-gold-muted text-gold" : "border-line text-fg-soft hover:bg-raised"}`}
                      >
                        <item.icon aria-hidden="true" className="size-4" />
                        {item.short}
                      </button>
                    </li>
                  ))}
                </ol>
                <div className="flex gap-4 rounded-lg border border-line bg-panel p-5">
                  <Icon
                    aria-hidden="true"
                    className="mt-1 size-5 shrink-0 text-gold"
                  />
                  <ul className="flex flex-col gap-3 text-sm leading-6 text-fg-soft">
                    {current.checks.map((text) => (
                      <li key={text} className="flex gap-2">
                        <Check
                          aria-hidden="true"
                          className="mt-1 size-4 shrink-0"
                        />
                        {text}
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="text-xs leading-6 text-fg-soft">{current.note}</p>
                <Progress
                  value={((step + 1) / STEPS.length) * 100}
                  aria-label="Tour progress"
                  className="h-1"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setMode(null);
                      if (!showLandingPreview(current.route))
                        router.push(current.route);
                    }}
                  >
                    {current.action}
                    <ArrowRight data-icon="inline-end" />
                  </Button>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      aria-label="Previous tour step"
                      disabled={step === 0}
                      onClick={() => setStep(step - 1)}
                    >
                      <ArrowLeft />
                    </Button>
                    <Button
                      onClick={() =>
                        step === STEPS.length - 1
                          ? complete()
                          : setStep(step + 1)
                      }
                    >
                      {step === STEPS.length - 1 ? "Ready to explore" : "Next"}
                      <ArrowRight data-icon="inline-end" />
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <label htmlFor="control-glossary-search" className="sr-only">
                  Search terms
                </label>
                <input
                  id="control-glossary-search"
                  placeholder="Search liquidity, market cap, mint…"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className="my-2 min-h-11 rounded-lg border border-line-strong bg-panel px-4 text-sm"
                />
                <dl className="flex max-h-80 flex-col gap-5 overflow-y-auto pr-2">
                  {entries.map((entry) => (
                    <div key={entry.label}>
                      <dt className="mb-1 font-medium text-fg">
                        {entry.label}
                      </dt>
                      <dd className="text-sm leading-6 text-fg-soft">
                        {entry.definition}
                      </dd>
                    </div>
                  ))}
                </dl>
                {!entries.length && (
                  <p className="py-6 text-sm text-fg-soft">
                    No matching terms. Try “pool” or “volume”.
                  </p>
                )}
              </>
            )}
          </DialogContent>
        </Dialog>
      </TooltipProvider>
    </GuideContext.Provider>
  );
}
