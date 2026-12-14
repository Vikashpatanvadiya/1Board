import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        base: "var(--bg-primary)",
        panel: "var(--bg-secondary)",
        raised: "var(--bg-elevated)",
        fg: "var(--text-primary)",
        "fg-soft": "var(--text-secondary)",
        "fg-faint": "var(--text-muted)",
        line: "var(--border)",
        "line-strong": "var(--border-accent)",
        gold: "var(--accent-gold)",
        "gold-muted": "var(--accent-gold-muted)",
        positive: "var(--positive)",
        negative: "var(--negative)",
        info: "var(--info)",

        // ── Aliases ──
        // Parts of the app were written against the raw CSS-variable names
        // (bg-bg-secondary, border-border, text-accent-gold, ...). Those
        // classes silently did nothing because the palette only exposed the
        // short names above. Both schemes now resolve to the same variables.
        border: "var(--border)",
        "border-accent": "var(--border-accent)",
        "bg-primary": "var(--bg-primary)",
        "bg-secondary": "var(--bg-secondary)",
        "bg-elevated": "var(--bg-elevated)",
        "bg-hover": "var(--bg-elevated)",
        "accent-gold": "var(--accent-gold)",
        "accent-gold-muted": "var(--accent-gold-muted)",
        "text-primary": "var(--text-primary)",
        "text-secondary": "var(--text-secondary)",
        "text-muted": "var(--text-muted)",
        "positive-muted": "var(--positive-muted)",
        "negative-muted": "var(--negative-muted)",
        "info-muted": "var(--info-muted)",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
