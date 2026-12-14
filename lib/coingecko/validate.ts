/** Reject malformed numerical inputs before they enter financial calculations. */
export function validateUpstream(endpoint: string, body: unknown): void {
  const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
  const numeric = (value: unknown) => value === null || value === undefined || ((typeof value === "number" || typeof value === "string") && value !== "" && Number.isFinite(Number(value)) && Number(value) >= 0);
  if (!body || typeof body !== "object") throw new Error(`Invalid CoinGecko response: ${endpoint}`);
  if (/\/ohlc(?:\/range)?$/.test(endpoint)) {
    if (!Array.isArray(body) || !body.every(row => Array.isArray(row) && row.length >= 5 && row.slice(0, 5).every(value => typeof value === "number" && Number.isFinite(value) && value >= 0))) throw new Error("Invalid OHLC rows");
  } else if (/\/market_chart$/.test(endpoint)) {
    if (!object(body) || !["prices", "market_caps", "total_volumes"].every(key => Array.isArray(body[key]) && (body[key] as unknown[]).every(row => Array.isArray(row) && row.length >= 2 && row.every(value => typeof value === "number" && Number.isFinite(value) && value >= 0)))) throw new Error("Invalid market history");
  } else if (/\/coins\/(markets|megafilter)$/.test(endpoint)) {
    if (!Array.isArray(body) || !body.every(row => object(row) && typeof row.id === "string" && ["current_price", "market_cap", "total_volume"].every(key => numeric(row[key])))) throw new Error("Invalid market rows");
  } else if (/\/onchain\/.+\/(?:new_pools|trending_pools|pools|pools\/multi\/[^/]+)$/.test(endpoint)) {
    if (!object(body) || !Array.isArray(body.data) || !body.data.every(row => object(row) && object(row.attributes) && typeof row.attributes.address === "string" && numeric(row.attributes.reserve_in_usd) && (row.attributes.reserve_in_usd != null))) throw new Error("Invalid pool rows");
  } else if (/\/top_holders$/.test(endpoint)) {
    if (!object(body) || !object(body.data) || !object(body.data.attributes) || !Array.isArray(body.data.attributes.holders) || !body.data.attributes.holders.every(row => object(row) && typeof row.address === "string" && row.percentage != null && numeric(row.percentage) && Number(row.percentage) <= 100)) throw new Error("Invalid holder rows");
  } else if (/\/trades$/.test(endpoint)) {
    if (!object(body) || !Array.isArray(body.data) || !body.data.every(row => object(row) && typeof row.id === "string" && object(row.attributes) && typeof row.attributes.tx_hash === "string" && Number.isFinite(Date.parse(String(row.attributes.block_timestamp))) && row.attributes.volume_in_usd != null && numeric(row.attributes.volume_in_usd))) throw new Error("Invalid trade rows");
  } else if (/\/ohlcv\//.test(endpoint)) {
    if (!object(body) || !object(body.data) || !object(body.data.attributes) || !Array.isArray(body.data.attributes.ohlcv_list) || !body.data.attributes.ohlcv_list.every(row => Array.isArray(row) && row.length >= 6 && row.every(value => typeof value === "number" && Number.isFinite(value) && value >= 0))) throw new Error("Invalid pool candles");
  } else if (/\/coins\/[^/]+$|\/coins\/solana\/contract\//.test(endpoint) && ![/\/categories$/, /\/top_gainers_losers$/].some(pattern => pattern.test(endpoint))) {
    if (!object(body) || typeof body.id !== "string" || typeof body.name !== "string") throw new Error("Invalid coin metadata");
  } else if (!Array.isArray(body) && !object(body)) throw new Error("Invalid upstream object");
}
