"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import type { ResolveResult } from "@/lib/types/terminal";

const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function isMint(s: string): boolean {
  return MINT_RE.test(s.trim());
}

export function GlobalSearch() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);

  // Keyboard shortcut: "/" focuses search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === "Escape") {
        inputRef.current?.blur();
        setValue("");
        setError(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleSubmit = useCallback(async (input: string) => {
    const trimmed = input.trim();
    if (!trimmed) return;

    if (!isMint(trimmed)) {
      setError("That does not look like a Solana mint address.");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const res = await fetch(`/api/token/resolve?mint=${encodeURIComponent(trimmed)}`);
      const data = await res.json() as ResolveResult & { error?: string; message?: string };

      if (!res.ok) {
        setError(data.message ?? "Invalid mint address.");
        return;
      }

      router.push(`/token/${trimmed}`);
      setValue("");
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  return (
    <div className="relative min-w-0 flex-1 max-w-xl">
      <div className="relative">
        {/* Search icon */}
        <svg
          className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-faint pointer-events-none"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
        </svg>

        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => { setValue(e.target.value); setError(null); }}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSubmit(value);
          }}
          placeholder="Find a token by its mint address…"
          className={
            "w-full rounded-lg border bg-panel py-3 pl-9 pr-16 text-sm text-fg placeholder-fg-faint outline-none transition-colors " +
            (error
              ? "border-negative focus:border-negative"
              : "border-line focus:border-line-strong")
          }
          aria-label="Search or paste Solana mint"
          autoComplete="off"
          spellCheck={false}
        />

        {/* Keyboard hint */}
        {!value && !focused && (
          <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 hidden rounded border border-line px-1.5 py-0.5 text-[10px] text-fg-faint sm:block">
            /
          </kbd>
        )}

        {/* Loading spinner or submit */}
        {value && (
          <button
            onClick={() => handleSubmit(value)}
            disabled={loading}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md bg-gold px-2.5 py-1 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {loading ? "…" : "Go"}
          </button>
        )}
      </div>

      {/* Inline error */}
      {error && (
        <p className="absolute top-full mt-1 text-xs text-negative">{error}</p>
      )}
    </div>
  );
}
