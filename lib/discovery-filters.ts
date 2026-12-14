export const DISCOVERY_SORTS = ["volume_desc", "market_cap_desc", "market_cap_asc", "price_change_percentage_24h_desc"] as const;
export function parseDiscoveryFilters(search: URLSearchParams) {
  const cap = Number(search.get("cap") ?? 100_000_000);
  const minCap = Number(search.get("minCap") ?? 1_000_000);
  const volume = Number(search.get("volume") ?? 100_000);
  const page = Number(search.get("page") ?? 1);
  const sort = search.get("sort") ?? "volume_desc";
  const momentum = search.get("momentum") ?? "any";
  if (![cap, minCap, volume].every(Number.isFinite) || cap <= 0 || minCap < 0 || minCap > cap || volume < 0 || !Number.isInteger(page) || page < 1 || page > 100 || !DISCOVERY_SORTS.some(value => value === sort) || !["any", "rising", "falling"].includes(momentum)) throw new RangeError("Check market cap bounds, volume, and filter selections.");
  return { cap, minCap, volume, page, sort, momentum };
}
