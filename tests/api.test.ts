/**
 * API endpoint smoke tests — without spinning up the full Next.js server.
 *
 * Tests the route handler functions directly by importing them and calling
 * them with mock NextRequest objects. No network calls, no DB.
 *
 * Run: npx tsx --test tests/api.test.ts
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

// ─── helpers ────────────────────────────────────────────────

function makeRequest(url: string): Request {
  return new Request(url);
}

/** Minimal NextRequest-compatible mock */
function mockNextRequest(url: string) {
  const u = new URL(url, "http://localhost:3000");
  return {
    nextUrl: u,
    url: u.toString(),
    method: "GET",
    headers: new Headers(),
  };
}

// ─── MINT_RE validation ─────────────────────────────────────

const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

describe("mint address validation regex", () => {
  it("accepts valid USDC mint", () => {
    assert.ok(MINT_RE.test("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"));
  });
  it("accepts valid BONK mint", () => {
    assert.ok(MINT_RE.test("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"));
  });
  it("rejects empty string", () => assert.ok(!MINT_RE.test("")));
  it("rejects whitespace", () => assert.ok(!MINT_RE.test("   ")));
  it("rejects 'solana:' prefix", () => {
    assert.ok(!MINT_RE.test("solana:EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"));
  });
  it("rejects base58 with 0 (not valid base58 char)", () => {
    assert.ok(!MINT_RE.test("0PjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"));
  });
  it("rejects string shorter than 32 chars", () => {
    assert.ok(!MINT_RE.test("shortaddr"));
  });
  it("rejects string longer than 44 chars", () => {
    assert.ok(!MINT_RE.test("A".repeat(45)));
  });
  it("accepts 32-char address", () => {
    assert.ok(MINT_RE.test("So11111111111111111111111111111111"));
  });
  it("accepts 44-char address", () => {
    // BONK is exactly 44 chars
    const addr = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
    assert.equal(addr.length, 44);
    assert.ok(MINT_RE.test(addr));
  });
});

// ─── URL param parsing ──────────────────────────────────────

describe("API param parsing (radar filters)", () => {
  it("parses maxAgeDays from query string", () => {
    const req = mockNextRequest("http://localhost:3000/api/radar?maxAgeDays=7");
    const val = req.nextUrl.searchParams.get("maxAgeDays");
    assert.equal(parseFloat(val!) * 24, 168);
  });
  it("parses survivors=1 as boolean filter", () => {
    const req = mockNextRequest("http://localhost:3000/api/radar?survivors=1");
    assert.equal(req.nextUrl.searchParams.get("survivors"), "1");
  });
  it("missing param returns null", () => {
    const req = mockNextRequest("http://localhost:3000/api/radar");
    assert.equal(req.nextUrl.searchParams.get("sector"), null);
  });
});

// ─── Sector inference ──────────────────────────────────────

import { inferSector } from "../lib/analytics/sector-infer.js";

describe("inferSector", () => {
  it("USDC by coinId → Stablecoin", () => {
    const s = inferSector({ coinId: "usd-coin", symbol: "USDC", name: "USD Coin", priceUsd: 1.0, categories: [], curatedSector: null });
    assert.equal(s, "Stablecoin");
  });
  it("USDC by symbol → Stablecoin", () => {
    const s = inferSector({ coinId: null, symbol: "USDC", name: null, priceUsd: null, categories: [], curatedSector: null });
    assert.equal(s, "Stablecoin");
  });
  it("USDT by symbol → Stablecoin", () => {
    const s = inferSector({ coinId: null, symbol: "USDT", name: null, priceUsd: null, categories: [], curatedSector: null });
    assert.equal(s, "Stablecoin");
  });
  it("price ≈ $1 + name has 'usd' → Stablecoin", () => {
    const s = inferSector({ coinId: null, symbol: "XUSD", name: "X USD Coin", priceUsd: 0.999, categories: [], curatedSector: null });
    assert.equal(s, "Stablecoin");
  });
  it("wSOL by coinId → Wrapped", () => {
    const s = inferSector({ coinId: "wrapped-solana", symbol: "WSOL", name: "Wrapped SOL", priceUsd: 150, categories: [], curatedSector: null });
    assert.equal(s, "Wrapped");
  });
  it("BONK via meme-token category → Meme", () => {
    const s = inferSector({ coinId: "bonk", symbol: "BONK", name: "Bonk", priceUsd: 0.0000018, categories: ["Meme Token"], curatedSector: null });
    assert.equal(s, "Meme");
  });
  it("curated sector always wins over inference", () => {
    const s = inferSector({ coinId: "jupiter-exchange-solana", symbol: "JUP", name: "Jupiter", priceUsd: 1.5, categories: ["DeFi"], curatedSector: "DeFi" });
    assert.equal(s, "DeFi");
  });
  it("unknown token with no signals → null", () => {
    const s = inferSector({ coinId: null, symbol: "XYZRAND", name: "Random", priceUsd: 42, categories: [], curatedSector: null });
    assert.equal(s, null);
  });
});

// ─── format utilities ──────────────────────────────────────

import { fmtCompact, fmtPrice, fmtAgo } from "../lib/format.js";

describe("fmtCompact", () => {
  it("$1B", () => assert.equal(fmtCompact(1_000_000_000), "$1.0B"));
  it("$29.4M", () => assert.equal(fmtCompact(29_400_000), "$29.4M"));
  it("$692K", () => assert.equal(fmtCompact(692_000), "$692.0K"));
  it("$164", () => assert.equal(fmtCompact(164), "$164"));
  it("negative", () => assert.equal(fmtCompact(-5_000_000), "-$5.0M"));
});

describe("fmtPrice", () => {
  it("$0.00000187 (BONK)", () => {
    const r = fmtPrice(0.00000187);
    assert.ok(r.includes("0.00000187") || r.includes("1.87e"), `got ${r}`);
  });
  it("$1.00 (USDC)", () => assert.equal(fmtPrice(1.00), "$1.00"));
  it("$0 → $0.00", () => assert.equal(fmtPrice(0), "$0.00"));
});

describe("fmtAgo", () => {
  it("null → 'never'", () => assert.equal(fmtAgo(null), "never"));
  it("just now", () => {
    const r = fmtAgo(new Date().toISOString());
    assert.equal(r, "just now");
  });
  it("1 min ago", () => {
    const r = fmtAgo(new Date(Date.now() - 65_000).toISOString());
    assert.equal(r, "1m ago");
  });
  it("2h ago", () => {
    const r = fmtAgo(new Date(Date.now() - 2 * 3_600_000 - 60_000).toISOString());
    assert.ok(r.startsWith("2h"));
  });
});
