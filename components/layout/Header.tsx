"use client";
import { Menu, CircleHelp, Play } from "lucide-react";
import { ConnectButton } from "@/components/solana/ConnectButton";
import { GlobalSearch } from "@/components/layout/GlobalSearch";
import { Button } from "@/components/primitives/button";
import { useGuide } from "@/components/onboarding/ProductGuide";
export function Header({
  onMenu,
  open = false,
}: {
  onMenu: () => void;
  open?: boolean;
}) {
  const { startTour, openGlossary } = useGuide();
  return (
    <header className="sticky top-0 z-30 flex min-h-20 items-center gap-3 border-b border-line bg-base px-4 md:px-8">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onMenu}
        id="control-open-navigation"
        aria-controls="control-mobile-navigation"
        aria-expanded={open}
        aria-label="Open navigation"
      >
        <Menu />
      </Button>
      <GlobalSearch />
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={openGlossary}
          aria-label="Explain market terms"
        >
          <CircleHelp />
        </Button>
        <Button
          variant="ghost"
          className="hidden sm:inline-flex"
          onClick={startTour}
        >
          <Play data-icon="inline-start" />
          Take a tour
        </Button>
        <ConnectButton />
      </div>
    </header>
  );
}
