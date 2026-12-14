"use client";

/**
 * SWR hooks for all terminal routes.
 * Follows the same pattern as lib/api.ts — API key stays on the server.
 */
import { reportSource } from "@/lib/source-status";
import useSWR, { type SWRConfiguration } from "swr";
import { ApiError } from "@/lib/api";
import type { TokenVerdict, ResolveResult } from "@/lib/types/terminal";
import type { HolderData } from "@/lib/solana/holders";
import type { DeployerResult } from "@/lib/solana/deployer";

async function fetcher<T>(url: string): Promise<T> {
  let res: Response;
  try { res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(60_000) }); }
  catch (error) { reportSource(url, null, true); throw error; }
  if (!res.ok) {
    reportSource(url, null, true);
    let code = "http_error";
    let message = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      code = body.error ?? code;
      message = body.message ?? message;
    } catch { /* non-JSON */ }
    throw new ApiError(res.status, code, message);
  }
  const data = await res.json();
  reportSource(url, data);
  return data as T;
}

const SLOW: SWRConfiguration = { revalidateOnFocus: true, refreshInterval: 60_000, keepPreviousData: true };
const FAST: SWRConfiguration = { revalidateOnFocus: true, refreshInterval: 30_000, keepPreviousData: true };

export function useTokenVerdict(mint: string | null) {
  return useSWR<TokenVerdict, ApiError>(
    mint ? `/api/token/${mint}` : null,
    fetcher,
    { ...FAST, dedupingInterval: 10_000 }
  );
}

export function useTokenHolders(mint: string | null) {
  return useSWR<HolderData, ApiError>(
    mint ? `/api/token/${mint}/holders` : null,
    fetcher,
    SLOW
  );
}

export function useTokenDeployer(mint: string | null) {
  return useSWR<DeployerResult, ApiError>(
    mint ? `/api/token/${mint}/deployer` : null,
    fetcher,
    SLOW
  );
}
