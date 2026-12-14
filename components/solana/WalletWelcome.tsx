"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { Wallet, ArrowRight } from "lucide-react";
import { Button } from "@/components/primitives/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/primitives/dialog";
const SEEN_KEY = "control-wallet-welcome-v1";
export function WalletWelcomeDialog({
  open,
  onContinue,
  onConnect,
}: {
  open: boolean;
  onContinue: () => void;
  onConnect: () => void;
}) {
  const choosingWallet = useRef(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onContinue();
      }}
    >
      <DialogContent
        className="max-w-md rounded-xl"
        onCloseAutoFocus={(event) => {
          if (choosingWallet.current) {
            event.preventDefault();
            choosingWallet.current = false;
          }
        }}
      >
        <span className="flex size-12 items-center justify-center rounded-xl border border-line bg-panel">
          <Wallet aria-hidden="true" className="size-5 text-gold" />
        </span>
        <p className="control-eyebrow">Welcome to Control</p>
        <DialogTitle className="text-2xl leading-tight">
          Connect a wallet?
        </DialogTitle>
        <DialogDescription className="text-sm leading-6">
          It’s optional. Connect to use wallet features, or explore the full
          research workspace without one.
        </DialogDescription>
        <div className="mt-2 flex flex-col gap-3">
          <Button
            onClick={() => {
              choosingWallet.current = true;
              onConnect();
            }}
          >
            <Wallet data-icon="inline-start" />
            Connect wallet
          </Button>
          <Button variant="outline" onClick={onContinue}>
            Continue without wallet
            <ArrowRight data-icon="inline-end" />
          </Button>
        </div>
        <p className="text-xs leading-5 text-fg-faint">
          You can connect later from the header. This welcome screen requests no
          signature or transaction.
        </p>
      </DialogContent>
    </Dialog>
  );
}
export function WalletWelcome() {
  const pathname = usePathname();
  const { connected, connecting } = useWallet();
  const { setVisible } = useWalletModal();
  const [open, setOpen] = useState(false);
  const prompted = useRef(false);
  useEffect(() => {
    if (connected) {
      setOpen(false);
      return;
    }
    if (
      pathname !== "/dashboard" ||
      connecting ||
      window.self !== window.top ||
      prompted.current
    )
      return;
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "seen";
    } catch {
      /* The in-memory flag still prevents repeated prompts. */
    }
    prompted.current = true;
    if (!seen) setOpen(true);
  }, [pathname, connected, connecting]);
  function dismiss() {
    try {
      sessionStorage.setItem(SEEN_KEY, "seen");
    } catch {
      /* Wallet connection is optional even without storage. */
    }
    setOpen(false);
  }
  return (
    <WalletWelcomeDialog
      open={open}
      onContinue={dismiss}
      onConnect={() => {
        dismiss();
        setVisible(true);
      }}
    />
  );
}
