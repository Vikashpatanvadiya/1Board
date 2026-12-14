import type { Recap } from "@/lib/types";
import { fmtCompact, fmtPrice, fmtPct } from "@/lib/format";
export interface RecapScene {
  title: string;
  value: string;
  caption: string;
}
export function recapScenes(recap: Recap): RecapScene[] {
  const scenes: RecapScene[] = [
    {
      title: "Solana market brief",
      value: recap.date,
      caption: "A dated market snapshot. Data by CoinGecko.",
    },
    {
      title: "SOL price",
      value: fmtPrice(recap.solPrice),
      caption: `${fmtPct(recap.solChange24h)} over 24 hours at capture.`,
    },
    {
      title: "SOL market cap",
      value: fmtCompact(recap.solMarketCap),
      caption: `${recap.solDominancePct.toFixed(2)}% of reported global market cap.`,
    },
  ];
  if (recap.gainers.length)
    scenes.push({
      title: "Leading tracked gainer",
      value: recap.gainers[0].name,
      caption: `${fmtPct(recap.gainers[0].change24h)} in 24 hours. Sampled universe, not the whole market.`,
    });
  if (recap.losers.length)
    scenes.push({
      title: "Leading tracked decliner",
      value: recap.losers[0].name,
      caption: `${fmtPct(recap.losers[0].change24h)} in 24 hours. Price moves do not establish their cause.`,
    });
  scenes.push({
    title: "Keep the evidence in view",
    value: "Control.",
    caption: `Captured ${recap.capturedAt}. Historical data. Not financial advice.`,
  });
  return scenes;
}
export function splitXPosts(input: string[], limit = 270): string[] {
  return input.flatMap((text) => {
    const words = text.trim().split(/\s+/);
    const parts: string[] = [];
    let line = "";
    for (let word of words) {
      while (Array.from(word).length > limit) {
        if (line) {
          parts.push(line);
          line = "";
        }
        parts.push(Array.from(word).slice(0, limit).join(""));
        word = Array.from(word).slice(limit).join("");
      }
      if (!word) continue;
      if (Array.from(`${line} ${word}`.trim()).length > limit) {
        parts.push(line);
        line = word;
      } else line = `${line} ${word}`.trim();
    }
    if (line) parts.push(line);
    return parts;
  });
}
export function recapCaptions(scenes: RecapScene[], seconds: number): string {
  const clock = (value: number) => {
    const ms = Math.round(value * 1000);
    return `${String(Math.floor(ms / 3600000)).padStart(2, "0")}:${String(Math.floor(ms / 60000) % 60).padStart(2, "0")}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`;
  };
  return scenes
    .map(
      (scene, index) =>
        `${index + 1}\n${clock((index * seconds) / scenes.length)} --> ${clock(((index + 1) * seconds) / scenes.length)}\n${scene.title}: ${scene.value}\n${scene.caption}`,
    )
    .join("\n\n");
}
