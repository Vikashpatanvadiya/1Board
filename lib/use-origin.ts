"use client";

import { useEffect, useState } from "react";

/**
 * The page's own origin, resolved after mount.
 *
 * Reading `window.location.origin` during render produces different HTML on the
 * server and the client, which React rejects as a hydration mismatch. This
 * returns null on the first render — matching the server — and the real origin
 * immediately afterwards.
 */
export function useOrigin(): string | null {
  const [origin, setOrigin] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  return origin;
}

/** True once mounted in the browser. */
export function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}
