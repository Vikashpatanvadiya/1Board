import { it } from "node:test";
import { strict as assert } from "node:assert";
import { createRequire } from "node:module";
import React from "react";
import { JSDOM } from "jsdom";
import type { WalletContextState } from "@solana/wallet-adapter-react";

it("offers a guest path once per session, opens wallet selection only on request, and skips embedded/already-connected views", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "http://localhost/dashboard",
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
    "sessionStorage",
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
  });
  const require = createRequire(`${process.cwd()}/package.json`);
  const { WalletContext } =
    require("@solana/wallet-adapter-react") as typeof import("@solana/wallet-adapter-react");
  const { WalletModalContext } =
    require("@solana/wallet-adapter-react-ui") as typeof import("@solana/wallet-adapter-react-ui");
  const { PathnameContext } =
    require("next/dist/shared/lib/hooks-client-context.shared-runtime") as typeof import("next/dist/shared/lib/hooks-client-context.shared-runtime");
  const { render, cleanup, waitFor } = await import("@testing-library/react");
  const { default: userEvent } = await import("@testing-library/user-event");
  const { WalletWelcome } = await import("../components/solana/WalletWelcome");
  const user = userEvent.setup({ document: dom.window.document });
  let modalRequests = 0,
    connectRequests = 0;
  const wallet: WalletContextState = {
    autoConnect: false,
    wallets: [],
    wallet: null,
    publicKey: null,
    connecting: false,
    connected: false,
    disconnecting: false,
    select() {},
    async connect() {
      connectRequests++;
    },
    async disconnect() {},
    async sendTransaction() {
      throw new Error("No transaction should be requested");
    },
    signTransaction: undefined,
    signAllTransactions: undefined,
    signMessage: undefined,
    signIn: undefined,
  };
  function tree(connected = false) {
    return React.createElement(
      PathnameContext.Provider,
      { value: "/dashboard" },
      React.createElement(
        WalletContext.Provider,
        { value: { ...wallet, connected } },
        React.createElement(
          WalletModalContext.Provider,
          {
            value: {
              visible: false,
              setVisible(open) {
                if (open) modalRequests++;
              },
            },
          },
          React.createElement(WalletWelcome),
        ),
      ),
    );
  }
  try {
    let view = render(tree());
    assert.ok(view.getByRole("dialog", { name: "Connect a wallet?" }));
    await user.click(
      view.getByRole("button", { name: "Continue without wallet" }),
    );
    await waitFor(() => assert.equal(view.queryByRole("dialog"), null));
    assert.equal(connectRequests, 0);
    cleanup();
    view = render(tree());
    assert.equal(view.queryByRole("dialog"), null);
    cleanup();
    dom.window.sessionStorage.clear();
    view = render(tree());
    await user.click(view.getByRole("button", { name: "Connect wallet" }));
    await waitFor(() => assert.equal(view.queryByRole("dialog"), null));
    assert.equal(modalRequests, 1);
    assert.equal(connectRequests, 0);
    cleanup();
    dom.window.sessionStorage.clear();
    view = render(tree());
    await user.keyboard("{Escape}");
    await waitFor(() => assert.equal(view.queryByRole("dialog"), null));
    cleanup();
    dom.window.sessionStorage.clear();
    view = render(tree(true));
    assert.equal(view.queryByRole("dialog"), null);
    cleanup();
    const outer = new JSDOM("");
    dom.reconfigure({ windowTop: outer.window });
    view = render(tree());
    assert.equal(view.queryByRole("dialog"), null);
    outer.window.close();
  } finally {
    cleanup();
    dom.window.close();
  }
});
