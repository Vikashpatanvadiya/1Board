import { it } from "node:test";
import { strict as assert } from "node:assert";
import React from "react";
import { SWRConfig } from "swr";
import { JSDOM } from "jsdom";
import type { LivePool } from "../lib/types";
it("portals the movers and pool dialogs outside layout, closes with Escape, and shows the available data", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "http://localhost",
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
  ] as const)
    Object.defineProperty(globalThis, name, {
      configurable: true,
      value: dom.window[name],
    });
  Object.assign(globalThis, {
    React,
    getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
    requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
    cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
  const { render, cleanup, waitFor } = await import("@testing-library/react");
  const { default: userEvent } = await import("@testing-library/user-event");
  const { CoinDetailDrawer } =
    await import("../components/modules/movers/CoinDetailDrawer");
  const { TokenDetailDrawer } =
    await import("../components/modules/survival/TokenDetailDrawer");
  const { useSurvivalStore } = await import("../lib/store/use-survival-store");
  const user = userEvent.setup({ document: dom.window.document });
  try {
    const Movers = () => {
      const [open, setOpen] = React.useState(true);
      return open
        ? React.createElement(CoinDetailDrawer, {
            token: {
              id: "test-coin",
              name: "Test coin",
              symbol: "TEST",
              image: "",
              marketCapRank: 1,
              priceUsd: 2,
              volume24hUsd: 100,
              changePct: 3,
            },
            onClose: () => setOpen(false),
          })
        : null;
    };
    const view = render(
      React.createElement(
        SWRConfig,
        {
          value: {
            isPaused: () => true,
            fallback: {
              "/api/coin/test-coin": {
                detail: {
                  market_data: { current_price: { usd: 2 } },
                  links: {},
                },
                chart: { prices: [] },
                insights: [],
              },
            },
          },
        },
        React.createElement(Movers),
      ),
    );
    const dialog = view.getByRole("dialog", {
      name: "Test coin market details",
    });
    assert.ok(!view.container.contains(dialog));
    assert.ok(dialog.className.includes("max-h-"));
    await user.keyboard("{Escape}");
    await waitFor(() => assert.equal(view.queryByRole("dialog"), null));
    cleanup();
    const pool: LivePool = {
      id: "test-pool",
      address: "pool",
      name: "Test pool",
      symbol: "TEST",
      baseTokenAddress: "mint",
      launchpad: "test",
      launchpadLabel: "Test DEX",
      initialLiquidity: 100,
      currentLiquidity: 80,
      priceUsd: 1e-9,
      volume24hUsd: 2,
      txns24h: 3,
      uniqueTraders24h: 2,
      createdAt: "2026-12-14T00:00:00Z",
      ageMinutes: 2,
      age: "2m",
      status: "new",
    };
    useSurvivalStore.getState().openDrawer(pool.id);
    const poolView = render(
      React.createElement(
        SWRConfig,
        {
          value: {
            isPaused: () => true,
            fallback: {
              "/api/chart?pool=pool&tf=24h": {
                candles: [],
                series: [],
                lastPrice: 0,
                changePct: null,
                attribution: "Data by CoinGecko",
              },
            },
          },
        },
        React.createElement(TokenDetailDrawer, { pools: [pool] }),
      ),
    );
    assert.ok(
      !poolView.container.contains(
        poolView.getByRole("dialog", { name: "Test pool pool details" }),
      ),
    );
    assert.ok(poolView.getByText("No candles yet"));
    assert.ok(poolView.getByText("$80"));
    await user.keyboard("{Escape}");
    await waitFor(() => assert.equal(poolView.queryByRole("dialog"), null));
    assert.equal(useSurvivalStore.getState().drawerOpen, false);
  } finally {
    cleanup();
    dom.window.close();
  }
});
