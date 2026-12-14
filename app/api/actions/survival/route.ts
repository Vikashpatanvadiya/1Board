import {
  Connection,
  PublicKey,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import { readSurvival } from "@/lib/analytics/survival";
import type { SurvivalPayload } from "@/lib/types";
import {
  actionError,
  actionHeaders,
  actionJson,
  rpcEndpoint,
  siteOrigin,
} from "@/lib/server/actions";

export const dynamic = "force-dynamic";

/** SPL Memo v2 — writes arbitrary bytes into the transaction log. */
const MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
);

/**
 * Blink: "stamp today's launchpad survival reading onchain".
 *
 * A survival statistic is only worth something if it was recorded before anyone
 * knew how the cohort turned out. This Action writes the current reading, its
 * sample size and a timestamp into a Memo instruction, so the claim is
 * timestamped on Solana and can be checked later against what the dashboard
 * says then.
 *
 * No value moves — the only cost is the network fee.
 */
export async function OPTIONS() {
  return new Response(null, { headers: actionHeaders });
}

interface Headline {
  title: string;
  description: string;
  memo: string;
}

function headline(payload: SurvivalPayload | null): Headline | null {
  if (!payload) return null;

  // The longest horizon that actually has matured pools behind it.
  const mature = payload.overall.rates.filter((r) => r.pct !== null);
  const best = mature[mature.length - 1];

  if (!best || best.pct === null) {
    return {
      title: "Solana launchpad survival — collection in progress",
      description:
        `Tracking ${payload.meta.poolsTracked.toLocaleString()} sampled Solana pools. ` +
        `No cohort has reached its first checkpoint yet, so there is no survival ` +
        `rate to stamp — this records the sample size and starts the clock. ` +
        `Data by CoinGecko.`,
      memo:
        `solana-survival | tracking ${payload.meta.poolsTracked} pools | ` +
        `no mature cohort | ${new Date().toISOString()} | data: CoinGecko`,
    };
  }

  return {
    title: `${best.pct}% of new Solana pools survive ${best.label}`,
    description:
      `Of ${best.sampleSize.toLocaleString()} sampled pools that reached ${best.label}, ` +
      `${best.pct}% still held more than $${payload.meta.liquidityFloorUsd.toLocaleString()} ` +
      `in liquidity. Stamp this reading onchain so it carries a timestamp from ` +
      `before the next cohort resolves. Data by CoinGecko.`,
    memo:
      `solana-survival | ${best.label}=${best.pct}% | n=${best.sampleSize} | ` +
      `floor=$${payload.meta.liquidityFloorUsd} | ${new Date().toISOString()} | ` +
      `data: CoinGecko`,
  };
}

export async function GET(request: Request) {
  const head = headline(await readSurvival());

  if (!head) {
    return actionError(
      "No survival snapshot has been collected yet. Run `npm run collect survival` first.",
      503
    );
  }

  const origin = siteOrigin(request);

  return actionJson({
    type: "action",
    icon: `${origin}/blink-icon.svg`,
    title: head.title,
    description: head.description,
    label: "Stamp onchain",
    links: {
      actions: [
        {
          type: "transaction",
          label: "Stamp this reading onchain",
          href: "/api/actions/survival",
        },
      ],
    },
  });
}

export async function POST(request: Request) {
  let account: string;
  try {
    const body = (await request.json()) as { account?: string };
    if (!body.account) return actionError("Missing `account` in request body.");
    account = body.account;
  } catch {
    return actionError("Request body must be JSON with an `account` field.");
  }

  let payer: PublicKey;
  try {
    payer = new PublicKey(account);
  } catch {
    return actionError("`account` is not a valid Solana public key.");
  }

  const head = headline(await readSurvival());
  if (!head) {
    return actionError("No survival snapshot available to stamp.", 503);
  }

  try {
    const connection = new Connection(rpcEndpoint(), "confirmed");
    const { blockhash, lastValidBlockHeight } =
      await connection.getLatestBlockhash();

    const transaction = new Transaction({
      feePayer: payer,
      blockhash,
      lastValidBlockHeight,
    }).add(
      new TransactionInstruction({
        programId: MEMO_PROGRAM_ID,
        // Memo takes no accounts of its own; the fee payer signs the tx.
        keys: [{ pubkey: payer, isSigner: true, isWritable: true }],
        data: Buffer.from(head.memo, "utf8"),
      })
    );

    return actionJson({
      type: "transaction",
      transaction: transaction
        .serialize({ requireAllSignatures: false, verifySignatures: false })
        .toString("base64"),
      message: head.title,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not build the transaction.";
    return actionError(`RPC error: ${message}`, 502);
  }
}
