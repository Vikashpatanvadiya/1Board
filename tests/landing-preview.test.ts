import { it } from "node:test";
import { strict as assert } from "node:assert";
import React from "react";
import { JSDOM } from "jsdom";
import { SWRConfig } from "swr";

it("lets a visitor try a position against real supplied pool evidence and open full tools without leaving the landing page", async () => {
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
  const { TooltipProvider } = await import("../components/primitives/tooltip");
  const { render, cleanup } = await import("@testing-library/react");
  const { default: userEvent } = await import("@testing-library/user-event");
  const { ProductPreview } =
    await import("../components/landing/ProductPreview");
  const mint = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
  const view = render(
    React.createElement(
      SWRConfig,
      {
        value: {
          isPaused: () => true,
          fallback: {
            [`/api/token/${mint}`]: {
              mint,
              generatedAt: "2026-12-15T00:00:00Z",
              stale: false,
              bestScreenedPool: {
                address: "observed",
                dex: "Observed DEX",
                reserveUsd: 100000,
                volume24hUsd: 20000,
                screenedCapacityUsd: 2000,
              },
            },
          },
        },
      },
      React.createElement(
        TooltipProvider,
        null,
        React.createElement(ProductPreview),
      ),
    ),
  );
  const user = userEvent.setup({ document: dom.window.document });
  try {
    await user.click(view.getByRole("button", { name: "Position check" }));
    assert.ok(view.getByText("Your amount is within this screen."));
    const input = view.getByLabelText("Position size · USD");
    await user.clear(input);
    await user.type(input, "5000");
    assert.ok(view.getByText("Your amount is above this screen."));
    await user.clear(input);
    assert.ok(view.getByText("Enter a positive position size."));
    assert.equal(
      view
        .getByRole("link", { name: "Open the full Exit Lab" })
        .getAttribute("href"),
      `/token/${mint}`,
    );
    await user.click(
      view.getByRole("link", { name: "Open the full Exit Lab" }),
    );
    assert.equal(
      view.getByTitle("Control workspace preview").getAttribute("src"),
      `/token/${mint}?preview=1`,
    );
    assert.equal(dom.window.location.pathname, "/");
    await user.click(view.getByRole("button", { name: "Market view" }));
    assert.equal(view.queryByLabelText("Position size · USD"), null);
    await user.click(
      view.getByRole("link", { name: "Open Solana market details" }),
    );
    assert.equal(
      view.getByTitle("Control workspace preview").getAttribute("src"),
      "/coins/solana?preview=1",
    );
    await user.click(view.getByRole("link", { name: "Discover" }));
    assert.equal(
      view.getByTitle("Control workspace preview").getAttribute("src"),
      "/discover?preview=1",
    );
    assert.equal(dom.window.location.pathname, "/");
  } finally {
    cleanup();
    dom.window.close();
  }
});
