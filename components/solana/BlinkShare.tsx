"use client";

import { useState } from "react";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useOrigin } from "@/lib/use-origin";

/**
 * Share card for the survival Blink.
 *
 * The point of stamping a survival reading onchain is that it is timestamped
 * before the cohort resolves — anyone can check later whether the number held
 * up, which is the one thing a screenshot of a dashboard cannot prove.
 */
export function BlinkShare() {
  const [copied, setCopied] = useState<string | null>(null);

  const origin = useOrigin();
  const actionUrl = `${origin ?? ""}/api/actions/survival`;
  const blinkUrl = `https://dial.to/?action=solana-action:${encodeURIComponent(
    actionUrl
  )}`;

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  };

  const local =
    origin === null ||
    origin.includes("localhost") ||
    origin.includes("127.0.0.1");

  return (
    <Card>
      <CardTitle right={<Badge tone="gold">Solana Action</Badge>}>
        Stamp this reading onchain
      </CardTitle>

      <p className="text-sm leading-6 text-fg-soft">
        A survival rate only means something if it was recorded before anyone
        knew how the cohort turned out. This Blink writes the current reading,
        its sample size and a timestamp into a Memo instruction on Solana, so
        the claim can be checked later against what this dashboard says then.
        Nothing moves but the network fee.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => copy("blink", blinkUrl)}>
          {copied === "blink" ? "Copied" : "Copy Blink link"}
        </Button>
        <Button variant="ghost" onClick={() => copy("action", actionUrl)}>
          {copied === "action" ? "Copied" : "Copy Action URL"}
        </Button>
        {!local && (
          <a href={blinkUrl} target="_blank" rel="noreferrer">
            <Button variant="ghost">Open in dial.to &rarr;</Button>
          </a>
        )}
      </div>

      {local && (
        <p className="mt-3 text-xs leading-5 text-fg-faint">
          Blink clients have to reach this Action over the public internet, so
          the link above only resolves once the app is deployed. The endpoint
          itself works locally — <code className="font-mono">curl</code> it to
          see the unsigned transaction.
        </p>
      )}
    </Card>
  );
}
