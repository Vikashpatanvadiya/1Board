import { ACTIONS_CORS_HEADERS } from "@solana/actions";

/**
 * Solana Actions must be reachable cross-origin from Blink clients (X, Dialect,
 * wallets), so every response carries the standard CORS headers plus the
 * protocol version header.
 */
export const actionHeaders: Record<string, string> = {
  ...ACTIONS_CORS_HEADERS,
  "x-action-version": "2.1.3",
  "x-blockchain-ids": "solana:mainnet",
  "content-type": "application/json",
};

export function actionJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: actionHeaders });
}

export function actionError(message: string, status = 400): Response {
  return actionJson({ message }, status);
}

/** The RPC the Action uses to fetch a blockhash. */
export function rpcEndpoint(): string {
  return (
    process.env.SOLANA_RPC ||
    process.env.NEXT_PUBLIC_SOLANA_RPC ||
    "https://api.mainnet-beta.solana.com"
  );
}

export function siteOrigin(request: Request): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (envUrl) return envUrl.replace(/\/$/, "");
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}
