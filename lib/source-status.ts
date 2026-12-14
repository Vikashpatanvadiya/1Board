"use client";
export function reportSource(url: string, data: unknown, failed = false) {
  if (typeof window === "undefined") return;
  const body = data as { stale?: boolean; dataAsOf?: string; generatedAt?: string } | null;
  window.dispatchEvent(new CustomEvent("1board-source-status", { detail: { url, stale: failed || body?.stale === true, at: body?.dataAsOf ?? body?.generatedAt ?? null } }));
}
