"use client";

/**
 * NewsFeed
 *
 * Displays a list of crypto news articles from the CoinGecko Pro /news endpoint,
 * with Solana-related articles surfaced first.
 */
import Link from "next/link";
import { storyHref } from "./SolanaNewspaper";
import { useNews } from "@/lib/api";
import { Card, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { LoadingPanel, ErrorPanel } from "@/components/ui/DataState";
import { fmtAgo } from "@/lib/format";

const SOLANA_KW = ["solana", " sol ", "pump", "jito", "bonk", "jupiter", "depin", "meme"];

function isSolana(title: string, desc: string | null): boolean {
  const t = `${title} ${desc ?? ""}`.toLowerCase();
  return SOLANA_KW.some((k) => t.includes(k));
}

export function NewsFeed({ limit = 12 }: { limit?: number }) {
  const { data, error, isLoading } = useNews();

  if (error && !data) return <ErrorPanel error={error} />;
  if (isLoading && !data) return <LoadingPanel rows={5} label="Loading news" />;
  if (!data) return null;

  const articles = data.articles.slice(0, limit);

  return (
    <Card>
      {error && <p role="status" className="mb-3 text-xs text-gold">News refresh delayed; showing the last successful reading.</p>}
      <CardTitle
        right={
          <span className="text-xs text-fg-faint">{fmtAgo(data.capturedAt)}</span>
        }
      >
        Solana News
      </CardTitle>

      <Link href="/news" className="mb-4 inline-flex min-h-10 items-center text-sm text-gold">Read the digital newspaper →</Link>
      <div className="divide-y divide-line/40">
        {articles.map((a, i) => {
          const sol = isSolana(a.title, a.description);
          return (
            <Link
              key={i}
              href={storyHref(a)}
              className="flex items-start gap-3 py-3 hover:bg-raised/50 rounded transition-colors px-1 group"
            >
              {a.thumb && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={a.thumb}
                  alt=""
                  className="h-12 w-16 rounded object-cover shrink-0 mt-0.5"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-2">
                  <p className="text-sm font-medium text-fg leading-snug group-hover:text-gold transition-colors line-clamp-2">
                    {a.title}
                  </p>
                  {sol && (
                    <Badge tone="gold" >SOL</Badge>
                  )}
                </div>
                {a.description && (
                  <p className="mt-1 text-xs text-fg-soft line-clamp-1">{a.description}</p>
                )}
                <div className="mt-1 flex items-center gap-2 text-[10px] text-fg-faint">
                  <span>{a.source}</span>
                  {a.author && <span>· {a.author}</span>}
                  <span>· {fmtAgo(a.publishedAt)}</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-fg-faint">
        Source:{" "}
        <a
          href="https://docs.coingecko.com/reference/news"
          className="hover:underline"
          target="_blank"
          rel="noreferrer"
        >
          CoinGecko /news
        </a>{" "}
        (Analyst+ plan) · SOL-related articles surfaced first.
      </p>
    </Card>
  );
}
