import { it } from "node:test";
import { strict as assert } from "node:assert";
import { holdingFrom } from "../lib/analytics/treasury";

const filing = { name: "Company", symbol: "TEST", country: "US", total_holdings: 2, total_entry_value_usd: 80, total_current_value_usd: 90, percentage_of_total_supply: 0.1 };
it("revalues filed units at current spot instead of reusing the filing's old valuation", () => {
  const holding = holdingFrom(filing, "solana", "SOL", 60);
  assert.equal(holding.value, 120);
  assert.equal(holding.pnl, 40);
  assert.equal(holding.pnlPct, 50);
  assert.equal(holding.breakEvenPrice, 40);
});
it("keeps absent cost basis unknown when refreshing a treasury position", () => {
  const holding = holdingFrom({ ...filing, total_entry_value_usd: 0 }, "solana", "SOL", 60);
  assert.equal(holding.value, 120);
  assert.equal(holding.costBasis, null);
  assert.equal(holding.pnl, null);
});
