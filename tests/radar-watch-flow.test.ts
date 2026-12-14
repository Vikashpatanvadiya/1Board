import { it } from "node:test";
import { strict as assert } from "node:assert";
import React from "react";
import { JSDOM } from "jsdom";

it("opens a prefilled watch from the Radar chip and saves the chosen position with real baseline evidence", async () => {
  const mint = "So11111111111111111111111111111111111111112";
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: `http://localhost/watchlist?mint=${mint}`,
    pretendToBeVisual: true,
  });
  for (const name of [
    "window",
    "self",
    "document",
    "navigator",
    "HTMLElement",
    "HTMLInputElement",
    "HTMLButtonElement",
    "Element",
    "Node",
    "NodeFilter",
    "MutationObserver",
    "CustomEvent",
    "Event",
    "MouseEvent",
    "KeyboardEvent",
    "DocumentFragment",
    "localStorage",
  ] as const)
    Object.defineProperty(globalThis, name, {
      configurable: true,
      value: dom.window[name],
    });
  Object.assign(globalThis, {
    React,
    getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
  });
  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async (url) => {
    requests++;
    assert.equal(String(url), `/api/token/${mint}`);
    return new Response(
      JSON.stringify({
        mint,
        name: "Wrapped SOL",
        symbol: "SOL",
        generatedAt: new Date().toISOString(),
        stale: false,
        exitPools: [
          {
            address: "observed-pool",
            dex: "Test DEX",
            reserveUsd: 100000,
            volume24hUsd: 100000,
          },
        ],
        poolCoverage: { complete: true },
      }),
      { status: 200 },
    );
  };
  const { render, waitFor, cleanup } = await import("@testing-library/react");
  const { default: userEvent } = await import("@testing-library/user-event");
  const { VerdictChip } = await import("../components/modules/VerdictChip");
  const { default: WatchlistPage } =
    await import("../app/(dashboard)/watchlist/page");
  const user = userEvent.setup({ document: dom.window.document });
  try {
    const chip = render(
      React.createElement(VerdictChip, {
        verdict: "watch",
        href: `/watchlist?mint=${mint}`,
        actionLabel: "Set up a watch for SOL",
      }),
    );
    assert.equal(
      chip
        .getByRole("link", { name: "Set up a watch for SOL" })
        .getAttribute("href"),
      `/watchlist?mint=${mint}`,
    );
    cleanup();
    const page = render(React.createElement(WatchlistPage));
    const address = page.getByLabelText("Watch mint") as HTMLInputElement;
    const size = page.getByLabelText("Watch position size") as HTMLInputElement;
    await waitFor(() => assert.equal(address.value, mint));
    assert.equal(dom.window.document.activeElement, size);
    await user.clear(size);
    await user.type(size, "750");
    await user.click(page.getByRole("button", { name: "Add watch" }));
    await waitFor(() =>
      assert.ok(
        page.getByText("Watch saved. Check again later to see changes."),
      ),
    );
    const saved = JSON.parse(
      dom.window.localStorage.getItem("1board-watchlist-v1")!,
    );
    assert.equal(saved[0].mint, mint);
    assert.equal(saved[0].amountUsd, 750);
    assert.equal(saved[0].readings.length, 1);
    assert.equal(requests, 1);
  } finally {
    cleanup();
    globalThis.fetch = originalFetch;
    dom.window.close();
  }
});

it("keeps rotation intensity on its stated 0–100 scale and distinguishes missing history", async () => {
  Object.assign(globalThis, { React });
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { DominantNarrativeCard } =
    await import("../components/modules/narratives/DominantNarrativeCard");
  const sector = {
    sector: "DeFi",
    marketCap: 1000000,
    change7dPct: 2,
    volume: 200000,
    volumeChangePct: null,
    dominancePct: 60,
    shareChange7dPp: 3,
    coinCount: 4,
  };
  const markup = renderToStaticMarkup(
    React.createElement(DominantNarrativeCard, {
      dominantSector: "DeFi",
      rotationScore: 0.2,
      wow: [sector],
    }),
  );
  assert.ok(markup.includes("20.0"));
  assert.ok(markup.includes("Moderate rotation"));
  assert.ok(!markup.includes("High rotation"));
  const missing = renderToStaticMarkup(
    React.createElement(DominantNarrativeCard, {
      dominantSector: null,
      rotationScore: 0,
      wow: [{ ...sector, shareChange7dPp: null }],
    }),
  );
  assert.ok(missing.includes("Building the comparison"));
  assert.ok(missing.includes("Largest current allocation"));
  assert.ok(!missing.includes("Low rotation"));
});
