import { it } from "node:test";
import { strict as assert } from "node:assert";
import React from "react";
import { JSDOM } from "jsdom";
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";

it("supports the full tour, Escape, focus return, glossary filtering, and tap-to-explain", async () => {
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
  ] as const) {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      value: dom.window[name],
    });
  }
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
  const { render, fireEvent, waitFor, cleanup } =
    await import("@testing-library/react");
  const { default: userEvent } = await import("@testing-library/user-event");
  const { AppRouterContext } =
    await import("next/dist/shared/lib/app-router-context.shared-runtime");
  const { ProductGuide, useGuide } =
    await import("../components/onboarding/ProductGuide");
  const { Term } = await import("../components/onboarding/Term");
  const { Sidebar } = await import("../components/layout/Sidebar");
  const { PathnameContext } =
    await import("next/dist/shared/lib/hooks-client-context.shared-runtime");
  const routes: string[] = [];
  const router: AppRouterInstance = {
    back() {},
    forward() {},
    refresh() {},
    push(href) {
      routes.push(href);
    },
    replace() {},
    async prefetch() {},
  };
  function Harness() {
    const guide = useGuide();
    const [navigationOpen, setNavigationOpen] = React.useState(false);
    return React.createElement(
      React.Fragment,
      null,
      React.createElement("button", { onClick: guide.startTour }, "Start tour"),
      React.createElement(
        "button",
        { onClick: guide.openGlossary },
        "Open glossary",
      ),
      React.createElement(Term, { term: "liquidity" }),
      React.createElement(
        "button",
        {
          id: "control-open-navigation",
          onClick: () => setNavigationOpen(true),
        },
        "Open navigation",
      ),
      React.createElement(
        PathnameContext.Provider,
        { value: "/" },
        React.createElement(Sidebar, {
          open: navigationOpen,
          onClose: () => setNavigationOpen(false),
        }),
      ),
    );
  }
  const view = render(
    React.createElement(
      AppRouterContext.Provider,
      { value: router },
      React.createElement(ProductGuide, null, React.createElement(Harness)),
    ),
  );
  const user = userEvent.setup({ document: dom.window.document });
  try {
    const trigger = view.getByRole("button", { name: "Start tour" });
    await user.click(trigger);
    assert.ok(
      view.getByRole("dialog", { name: "Find a market worth understanding." }),
    );
    assert.equal(
      view.getByRole("progressbar").getAttribute("aria-valuenow"),
      "25",
    );
    await user.click(view.getByRole("button", { name: "Next" }));
    assert.ok(
      view.getByRole("dialog", { name: "See what is behind the price." }),
    );
    await user.click(view.getByRole("button", { name: "Next" }));
    assert.ok(
      view.getByRole("dialog", { name: "Put your position in context." }),
    );
    await user.click(view.getByRole("button", { name: "Next" }));
    assert.ok(view.getByRole("dialog", { name: "Come back to what changed." }));
    await user.click(view.getByRole("button", { name: "Ready to explore" }));
    await waitFor(() => assert.equal(view.queryByRole("dialog"), null));
    assert.equal(dom.window.document.activeElement, trigger);
    await user.click(trigger);
    await user.keyboard("{Escape}");
    await waitFor(() => assert.equal(view.queryByRole("dialog"), null));
    assert.equal(dom.window.document.activeElement, trigger);
    await user.click(view.getByRole("button", { name: "Open glossary" }));
    await user.type(view.getByLabelText("Search terms"), "unmatchedword");
    assert.ok(view.getByText("No matching terms. Try “pool” or “volume”."));
    await user.clear(view.getByLabelText("Search terms"));
    await user.type(view.getByLabelText("Search terms"), "cost basis");
    assert.ok(view.getByText("Cost basis", { selector: "dt" }));
    await user.keyboard("{Escape}");
    await waitFor(() => assert.equal(view.queryByRole("dialog"), null));
    // A click (touch equivalent) opens a persistent explanation, independent of hover.
    await user.click(view.getByRole("button", { name: "Explain Liquidity" }));
    assert.ok(view.getByRole("dialog"));
    assert.ok(view.getByText(/reported dollar value of assets/));
    await user.keyboard("{Escape}");
    await waitFor(() => assert.equal(view.queryByRole("dialog"), null));
    const menu = view.getByRole("button", { name: "Open navigation" });
    await user.click(menu);
    assert.ok(view.getByRole("dialog", { name: "Control navigation" }));
    await user.keyboard("{Escape}");
    await waitFor(() => assert.equal(view.queryByRole("dialog"), null));
    assert.equal(dom.window.document.activeElement, menu);
    await user.click(menu);
    await user.click(view.getByRole("button", { name: "Take a tour" }));
    assert.ok(
      view.getByRole("dialog", { name: "Find a market worth understanding." }),
    );
    await user.keyboard("{Escape}");
    await waitFor(() => assert.equal(view.queryByRole("dialog"), null));
    assert.equal(dom.window.document.activeElement, menu);
    await user.click(trigger);
    await user.click(view.getByRole("button", { name: "Open Discovery" }));
    assert.deepEqual(routes, ["/discover"]);
  } finally {
    cleanup();
    dom.window.close();
  }
});
