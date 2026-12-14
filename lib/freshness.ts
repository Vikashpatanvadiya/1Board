/** Shared polling contracts. These are check intervals, not promises of new upstream data. */
export const MODULE_INTERVALS = {
  narratives: 60, treasury: 60, "market-intel": 300, news: 300,
  trending: 120, "newly-listed": 300, "global-defi": 300,
  "top-movers": 60, survival: 300, radar: 60,
} as const;
export type ModuleName = keyof typeof MODULE_INTERVALS;
export function upstreamMaxAge(endpoint: string, pro: boolean): number | null {
  const marketSeconds = pro ? 60 : 120;
  if (/^\/coins\/markets$|\/tokens\/[^/]+\/pools$|\/trending_pools$/.test(endpoint)) return pro ? 30 : 120;
  if (/\/coins\/top_gainers_losers$|\/coins\/[^/]+\/(?:ohlc|market_chart)$|^\/coins\/[^/]+$|\/coins\/solana\/contract\//.test(endpoint)) return marketSeconds;
  if (endpoint === "/search/trending") return 120;
  if (/\/global|\/news$|\/coins\/list\/new$|\/holders_chart$|\/top_holders$/.test(endpoint)) return 300;
  return null;
}
export function sourceTime(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const meta = body.meta && typeof body.meta === "object" ? body.meta as Record<string, unknown> : {};
  const candidate = body.dataAsOf ?? body.generatedAt ?? body.capturedAt ?? meta.dataAsOf ?? meta.capturedAt;
  return typeof candidate === "string" && Number.isFinite(Date.parse(candidate)) ? candidate : null;
}
