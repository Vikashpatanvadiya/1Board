"use client";
import { showLandingPreview } from "@/lib/landing-preview";
import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  Play,
  Compass,
  ScanLine,
  Bookmark,
  Clapperboard,
  Check,
  ChevronRight,
  CircleHelp,
  Activity,
} from "lucide-react";
import { ControlLogo } from "@/components/brand/ControlLogo";
import { Button } from "@/components/primitives/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/primitives/accordion";
import { useGuide } from "@/components/onboarding/ProductGuide";
import { ProductPreview } from "./ProductPreview";
const WORKFLOW = [
  {
    number: "01",
    title: "Find a market.",
    text: "Screen smaller Solana tokens by size and trading activity.",
    icon: Compass,
    href: "/discover",
    link: "Explore discovery",
  },
  {
    number: "02",
    title: "Look beneath it.",
    text: "Compare price, pool reserves, and recent trades.",
    icon: ScanLine,
    href: "/token",
    link: "Enter the terminal",
  },
  {
    number: "03",
    title: "Keep perspective.",
    text: "Test a position size. Save it. See what changes.",
    icon: Bookmark,
    href: "/watchlist",
    link: "Build your watchlist",
  },
];
export function ControlLanding() {
  const { startTour } = useGuide();
  function stayInPreview(event: React.MouseEvent<HTMLDivElement>) {
    const href = (event.target as Element)
      .closest("a[href]")
      ?.getAttribute("href");
    if (!href || href === "/" || href === "/dashboard" || !href.startsWith("/"))
      return;
    if (showLandingPreview(href)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }
  return (
    <div
      onClickCapture={stayInPreview}
      className="control-landing min-h-screen overflow-x-clip bg-base text-fg"
    >
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-50 rounded bg-gold p-3 text-base focus:not-sr-only"
      >
        Skip to content
      </a>
      <header className="landing-nav sticky top-0 z-30 border-b border-line bg-base">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-5 px-5 md:px-8">
          <Link href="/" aria-label="Control home">
            <ControlLogo />
          </Link>
          <nav
            aria-label="Landing navigation"
            className="hidden items-center gap-8 text-sm text-fg-soft md:flex"
          >
            <a href="#product" className="hover:text-fg">
              The product
            </a>
            <a href="#workflow" className="hover:text-fg">
              How it works
            </a>
            <a href="#questions" className="hover:text-fg">
              Questions
            </a>
          </nav>
          <Button asChild>
            <Link href="/dashboard">
              Open Control
              <ArrowUpRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>
      </header>
      <main id="main-content">
        <section
          className="landing-hero relative mx-auto flex max-w-7xl flex-col items-center px-5 pb-10 pt-16 text-center md:px-8 md:pb-14 md:pt-24"
          aria-labelledby="landing-title"
        >
          <div className="landing-orbit" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <p className="control-eyebrow relative flex items-center justify-center gap-2">
            <span className="size-1.5 rounded-full bg-gold" />A clearer view of
            Solana
          </p>
          <h1 id="landing-title" className="landing-headline relative mt-7">
            Look beyond
            <br />
            the <span className="text-gold">price.</span>
          </h1>
          <p className="relative mt-6 max-w-lg text-base leading-7 text-fg-soft md:text-lg">
            Understand the market behind a token.
            <br className="hidden sm:block" /> Put your next position in
            context.
          </p>
          <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/dashboard">
                Take Control
                <ArrowUpRight data-icon="inline-end" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" onClick={startTour}>
              <Play data-icon="inline-start" />
              Show me around
            </Button>
          </div>
          <div className="relative mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-fg-faint">
            <span className="flex items-center gap-1.5">
              <Check aria-hidden="true" className="size-3" />
              No wallet needed to explore
            </span>
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 hover:text-fg"
            >
              <Activity aria-hidden="true" className="size-3" />
              Data by CoinGecko
            </a>
          </div>
        </section>
        <section
          id="product"
          className="landing-section relative mx-auto max-w-7xl scroll-mt-24 px-4 pb-16 md:px-8 md:pb-24"
          aria-label="Explore the product"
        >
          <ProductPreview />
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-fg-faint">
            <span>
              An actual product view. Source times and missing data stay
              visible.
            </span>
            <Link
              href="/dashboard"
              className="inline-flex min-h-10 items-center gap-2 text-fg-soft hover:text-gold"
            >
              Explore the full workspace
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </section>
        <section
          id="workflow"
          className="landing-section border-y border-line bg-panel/30 px-5 py-16 md:px-8 md:py-24"
          aria-labelledby="workflow-title"
        >
          <div className="mx-auto max-w-7xl">
            <div className="mb-10 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="control-eyebrow">
                  From a token to a clearer decision
                </p>
                <h2
                  id="workflow-title"
                  className="mt-4 text-3xl font-medium leading-tight md:text-5xl"
                >
                  Less guesswork.
                  <br />A little more context.
                </h2>
              </div>
              <p className="max-w-xs text-sm leading-6 text-fg-soft">
                One research flow, from the first look to the next check.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {WORKFLOW.map((item) => (
                <Link
                  href={item.href}
                  key={item.number}
                  className="group flex flex-col gap-6 rounded-xl border border-line bg-base p-6 transition-colors hover:border-line-strong"
                >
                  <div className="flex items-center justify-between">
                    <item.icon
                      aria-hidden="true"
                      className="size-5 text-gold"
                    />
                    <span className="font-mono text-xs text-fg-faint">
                      {item.number} / 03
                    </span>
                  </div>
                  <div>
                    <h3 className="text-xl font-medium">{item.title}</h3>
                    <p className="mt-3 max-w-xs text-sm leading-6 text-fg-soft">
                      {item.text}
                    </p>
                  </div>
                  <span className="mt-auto flex min-h-10 items-center justify-between border-t border-line pt-4 text-sm">
                    {item.link}
                    <ArrowUpRight
                      aria-hidden="true"
                      className="size-4 text-fg-faint group-hover:text-gold"
                    />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
        <section
          className="landing-section mx-auto grid max-w-7xl items-center gap-8 px-5 py-16 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:px-8 md:py-24"
          aria-labelledby="media-title"
        >
          <div>
            <p className="control-eyebrow">Research that travels</p>
            <h2
              id="media-title"
              className="mt-4 text-3xl font-medium leading-tight md:text-5xl"
            >
              Find the signal.
              <br />
              Tell the story.
            </h2>
            <p className="mt-5 max-w-sm text-sm leading-7 text-fg-soft">
              Turn a dated market recap into a video, image, or X draft. Keep
              the numbers, source, and context together.
            </p>
            <Button asChild variant="outline" className="mt-7">
              <Link href="/recap">
                Open the recap studio
                <ArrowUpRight data-icon="inline-end" />
              </Link>
            </Button>
          </div>
          <div className="landing-media-card overflow-hidden rounded-xl border border-line bg-panel">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <span className="control-eyebrow">The recap studio</span>
              <Clapperboard
                aria-hidden="true"
                className="size-4 text-fg-faint"
              />
            </div>
            <div
              className="landing-media-art relative flex min-h-64 items-center justify-center overflow-hidden p-8"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 240 140"
                className="relative w-64 text-gold"
                fill="none"
              >
                <path
                  d="M34 117 100 23h40l66 94h-49l-37-55-37 55Z"
                  stroke="currentColor"
                  strokeWidth="1"
                />
                <path
                  d="M58 117 110 43h20l52 74M85 117l35-51 35 51M34 127h172M24 117V23h192v94"
                  stroke="currentColor"
                  strokeOpacity=".35"
                  strokeWidth=".6"
                />
                <circle cx="120" cy="23" r="3" fill="currentColor" />
              </svg>
              <span className="absolute bottom-4 left-5 font-mono text-[10px] uppercase tracking-widest text-fg-faint">
                Control / Research in motion
              </span>
            </div>
            <div className="grid grid-cols-3 border-t border-line text-center text-xs text-fg-soft">
              {["Video + captions", "PNG snapshot", "X post drafts"].map(
                (label) => (
                  <span key={label} className="px-2 py-4">
                    {label}
                  </span>
                ),
              )}
            </div>
          </div>
        </section>
        <section
          id="questions"
          className="landing-section border-y border-line bg-panel/30 px-5 py-16 md:px-8 md:py-20"
          aria-labelledby="questions-title"
        >
          <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-[.75fr_1.25fr]">
            <div>
              <p className="control-eyebrow">A few things to know</p>
              <h2
                id="questions-title"
                className="mt-4 text-3xl font-medium md:text-4xl"
              >
                Clarity starts here.
              </h2>
              <button
                onClick={startTour}
                className="mt-5 inline-flex min-h-10 items-center gap-2 text-sm text-fg-soft hover:text-gold"
              >
                <CircleHelp aria-hidden="true" className="size-4" />
                Take the short tour
                <ChevronRight aria-hidden="true" className="size-4" />
              </button>
            </div>
            <Accordion type="single" collapsible>
              <AccordionItem value="purpose">
                <AccordionTrigger>
                  What does Control help me understand?
                </AccordionTrigger>
                <AccordionContent>
                  A token’s price is only one signal. Control brings together
                  trading activity, pool reserves, historical observations, and
                  a position-size screen so you can research the market behind
                  it.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="wallet">
                <AccordionTrigger>
                  Do I need a wallet or an account?
                </AccordionTrigger>
                <AccordionContent>
                  No wallet is needed to explore market data. Watches are stored
                  in your current browser. Wallet features are optional.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="quote">
                <AccordionTrigger>
                  Is the position screen a trade quote?
                </AccordionTrigger>
                <AccordionContent>
                  No. It compares a position with reported pool reserves and
                  trading volume. It does not execute trades, predict slippage,
                  or guarantee an exit price.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="source">
                <AccordionTrigger>
                  Where do the numbers come from?
                </AccordionTrigger>
                <AccordionContent>
                  Market data comes from CoinGecko. Each workspace shows source
                  times and delayed readings. Historical studies and dated
                  recaps describe their recorded captures.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </section>
        <section className="landing-section mx-auto flex max-w-7xl flex-col items-center gap-6 px-5 py-20 text-center md:px-8 md:py-24">
          <p className="control-eyebrow">Your market. In perspective.</p>
          <h2 className="text-4xl font-medium leading-tight md:text-6xl">
            Make your next move
            <br />
            with more <span className="text-gold">Control.</span>
          </h2>
          <Button asChild size="lg">
            <Link href="/dashboard">
              Enter the workspace
              <ArrowUpRight data-icon="inline-end" />
            </Link>
          </Button>
        </section>
      </main>
      <footer className="border-t border-line px-5 py-7 md:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5">
          <Link href="/" aria-label="Control home">
            <ControlLogo />
          </Link>
          <div className="flex flex-wrap gap-5 text-xs text-fg-faint">
            <Link href="/news" className="hover:text-fg">
              Crypto News
            </Link>
            <Link href="/field-note" className="hover:text-fg">
              Field notes
            </Link>
            <a
              href="https://github.com/Vikashpatanvadiya/1Board"
              target="_blank"
              rel="noreferrer"
              className="hover:text-fg"
            >
              GitHub ↗
            </a>
            <span>Data by CoinGecko · Research, not financial advice.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
