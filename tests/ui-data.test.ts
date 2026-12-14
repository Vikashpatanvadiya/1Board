import { it } from "node:test";
import { strict as assert } from "node:assert";
import { chartPriceFormat } from "../lib/chart-precision";
import { parseDiscoveryFilters } from "../lib/discovery-filters";
it("keeps small token prices visible without rounding them to zero", () => {
  const format = chartPriceFormat([0.000002, 0.0000018]);
  assert.ok(format.precision >= 8);
  assert.ok(format.minMove < 0.0000018);
  assert.equal(chartPriceFormat([50, 60]).precision, 2);
});
it("validates discovery bounds and sort values before calling CoinGecko", () => {
  assert.equal(parseDiscoveryFilters(new URLSearchParams()).minCap, 1_000_000);
  assert.throws(() => parseDiscoveryFilters(new URLSearchParams("minCap=500&cap=10")));
  assert.throws(() => parseDiscoveryFilters(new URLSearchParams("momentum=invalid")));
  assert.throws(() => parseDiscoveryFilters(new URLSearchParams("sort=invalid")));
  assert.equal(parseDiscoveryFilters(new URLSearchParams("momentum=rising&sort=market_cap_asc")).momentum, "rising");
});
