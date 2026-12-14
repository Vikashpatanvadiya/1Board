/**
 * Weekly narrative note generator.
 *
 * Uses the OpenAI Chat API when OPENAI_API_KEY is set.
 * Falls back to a deterministic template note otherwise — the dashboard
 * still shows something useful without the key.
 */

import type { SectorWow } from "@/lib/types";

export interface NoteInput {
  week: string;
  sectors: SectorWow[];
  dominantSector: string | null;
  rotationScore: number;
  universeMarketCap: number;
}

const SYSTEM_PROMPT = `You are a concise, data-driven crypto analyst. \
Write a short weekly market-sector recap (~200 words) for the Solana ecosystem. \
Use a professional tone. Include the dominant sector, biggest gainers/losers, and \
a brief overall rotation comment. \
Do NOT fabricate numbers — only use the values supplied in the JSON payload. \
Return plain text only, no markdown headers.`;

function buildUserPayload(input: NoteInput): string {
  const fmtB = (n: number) =>
    n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : `$${(n / 1e6).toFixed(0)}M`;

  const sectorsJson = input.sectors.map((s) => ({
    name: s.sector,
    cap_usd: fmtB(s.marketCap),
    share_pct: s.dominancePct,
    delta_share_pp: s.shareChange7dPp,
    delta_cap_pct: s.change7dPct,
  }));

  return JSON.stringify(
    {
      week: input.week,
      universe_market_cap: fmtB(input.universeMarketCap),
      dominant: input.dominantSector,
      rotation_score: input.rotationScore.toFixed(4),
      sectors: sectorsJson,
    },
    null,
    2
  );
}

/** Deterministic fallback note — same logic as the original buildNote. */
function templateNote(input: NoteInput): string {
  const { sectors, universeMarketCap, week } = input;
  const fmtB = (n: number) =>
    n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : `$${(n / 1e6).toFixed(0)}M`;

  const rotating = sectors
    .filter((w) => w.shareChange7dPp !== null)
    .slice()
    .sort((a, b) => (b.shareChange7dPp ?? 0) - (a.shareChange7dPp ?? 0));

  const lines: string[] = [];
  const totalCoins = sectors.reduce((a, w) => a + w.coinCount, 0);

  lines.push(
    `${week} — Tracked Solana universe: ${fmtB(universeMarketCap)} across ${totalCoins} tokens in ${sectors.length} sectors.`
  );

  const gainer = rotating[0];
  const loser = rotating[rotating.length - 1];

  if (gainer && (gainer.shareChange7dPp ?? 0) > 0) {
    lines.push(
      `${gainer.sector} gained ${gainer.shareChange7dPp?.toFixed(2)}pp of share ` +
        `over 7 days to ${gainer.dominancePct.toFixed(1)}%, on a ` +
        `${gainer.change7dPct >= 0 ? "+" : ""}${gainer.change7dPct}% ` +
        `cap-weighted price move.`
    );
  }

  if (loser && (loser.shareChange7dPp ?? 0) < 0 && loser !== gainer) {
    lines.push(
      `${loser.sector} lost ${Math.abs(loser.shareChange7dPp ?? 0).toFixed(2)}pp ` +
        `to ${loser.dominancePct.toFixed(1)}%, with constituents ` +
        `${loser.change7dPct >= 0 ? "up" : "down"} ` +
        `${Math.abs(loser.change7dPct)}% on a cap-weighted basis.`
    );
  }

  const best = [...sectors].sort((a, b) => b.change7dPct - a.change7dPct)[0];
  const worst = [...sectors].sort((a, b) => a.change7dPct - b.change7dPct)[0];
  if (best && worst) {
    lines.push(
      `Widest 7d spread: ${best.sector} ` +
        `${best.change7dPct >= 0 ? "+" : ""}${best.change7dPct}% ` +
        `against ${worst.sector} ${worst.change7dPct}%.`
    );
  }

  const scoreLabel = input.rotationScore > 0.03 ? "moderate" : "low";
  lines.push(
    `Overall rotation this week was ${scoreLabel} (score ${input.rotationScore.toFixed(4)}). ` +
      `Share is measured against the tracked universe, not all of Solana. ` +
      `Data: CoinGecko API.`
  );

  return lines.join("\n\n");
}

export async function generateNote(input: NoteInput): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return templateNote(input);
  }

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        max_tokens: 400,
        temperature: 0.4,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: buildUserPayload(input) },
        ],
      }),
      // Don't let a slow LLM stall the collector indefinitely.
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      console.warn(`[note-generator] OpenAI error ${res.status} — using template`);
      return templateNote(input);
    }

    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = json.choices?.[0]?.message?.content?.trim();
    if (!text) return templateNote(input);
    return text;
  } catch (err) {
    console.warn("[note-generator] OpenAI call failed — using template:", err);
    return templateNote(input);
  }
}
