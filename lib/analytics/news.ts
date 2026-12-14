/**
 * Crypto News — Analyst-plan (Pro+) only.
 *
 * Fetches the latest crypto news articles from CoinGecko and surfaces
 * Solana-related ones at the top using keyword matching.
 *
 * Actual response shape (verified against the live API):
 *   /news returns a plain array of articles — not { data: [] }.
 *   Fields: title, url, image, author, posted_at, source_name, related_coin_ids
 *
 * Data source: CoinGecko API — https://www.coingecko.com/en/api
 */
import { getCryptoNews } from "@/lib/coingecko/endpoints";
import type { CgNewsArticle } from "@/lib/coingecko/types";
import type { NewsArticle, NewsPayload } from "@/lib/types";

const SOLANA_KEYWORDS = [
  "solana",
  " sol ",
  "sol,",
  "sol.",
  "depin",
  "jupiter",
  "jup",
  "raydium",
  "pump.fun",
  "pumpfun",
  "meme coin",
  "memecoin",
  "jito",
  "bonk",
  "dogwifhat",
  "wif ",
];

function isSolanaRelated(title: string, desc: string | null | undefined): boolean {
  const text = `${title} ${desc ?? ""}`.toLowerCase();
  return SOLANA_KEYWORDS.some((kw) => text.includes(kw));
}

export async function computeNews(pages = 1): Promise<NewsPayload> {
  const pageNums = Array.from({ length: Math.min(pages, 2) }, (_, i) => i + 1);
  const results = await Promise.all(pageNums.map((p) => getCryptoNews(p)));

  // The API returns a plain array; flatten all pages
  const allRaw: CgNewsArticle[] = results.flat();

  const articles: NewsArticle[] = allRaw.map((a) => ({
    title: a.title,
    url: a.url,
    author: a.author ?? null,
    description: null, // field not present in this endpoint
    thumb: a.image ?? null,
    source: a.source_name ?? "CoinGecko",
    publishedAt: a.posted_at, // already an ISO string
  }));

  // Sort: Solana-related first, then by recency
  articles.sort((a, b) => {
    const aSol = isSolanaRelated(a.title, a.description) ? 1 : 0;
    const bSol = isSolanaRelated(b.title, b.description) ? 1 : 0;
    if (aSol !== bSol) return bSol - aSol;
    return b.publishedAt.localeCompare(a.publishedAt);
  });

  return {
    capturedAt: new Date().toISOString(),
    articles,
    total: articles.length,
  };
}
