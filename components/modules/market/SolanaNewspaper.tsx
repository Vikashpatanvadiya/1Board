"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useNews } from "@/lib/api";
import { LoadingPanel, ErrorPanel } from "@/components/ui/DataState";
import { fmtAgo } from "@/lib/format";
import type { NewsArticle } from "@/lib/types";
import { Button } from "@/components/primitives/button";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
export const storyHref = (article: NewsArticle) =>
  `/news?story=${encodeURIComponent(article.url)}`;
function Section({
  article,
  lead = false,
}: {
  article: NewsArticle;
  lead?: boolean;
}) {
  return (
    <article className="flex flex-col gap-4 border-b border-current/20 pb-6">
      {article.thumb && (
        <img
          src={article.thumb}
          alt=""
          className={`w-full object-cover grayscale ${lead ? "max-h-80" : "max-h-48"}`}
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      )}
      <p className="newspaper-kicker">
        {article.source} · {fmtAgo(article.publishedAt)}
      </p>
      <h3
        className={
          lead
            ? "text-3xl font-bold leading-tight md:text-4xl"
            : "text-xl font-bold leading-snug"
        }
      >
        <Link href={storyHref(article)} className="hover:underline">
          {article.title}
        </Link>
      </h3>
      {article.description && (
        <p className="leading-7">{article.description}</p>
      )}
      <Link
        className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold underline underline-offset-4"
        href={storyHref(article)}
      >
        Read the briefing <ArrowUpRight aria-hidden="true" className="size-4" />
      </Link>
    </article>
  );
}
export function SolanaNewspaper() {
  const params = useSearchParams();
  const { data, error, isLoading, mutate } = useNews();
  const selected = data?.articles.find(
    (article) => article.url === params.get("story"),
  );
  if (error && !data)
    return <ErrorPanel error={error} onRetry={() => mutate()} />;
  if (!data || (isLoading && !data))
    return <LoadingPanel rows={8} label="Opening Solana News" />;
  return (
    <section
      className="solana-newspaper"
      aria-label="Solana News digital newspaper"
    >
      <div className="newspaper-kicker flex flex-wrap justify-between gap-3 border-b border-current pb-3">
        <span>Published by Control</span>
        <span>
          CoinGecko news desk ·{" "}
          {new Date(data.capturedAt).toLocaleDateString("en-US", {
            timeZone: "UTC",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </span>
        <span>Digital edition</span>
      </div>
      <header className="border-b-4 border-double border-current py-5 text-center">
        <Link href="/news" className="newspaper-masthead">
          Solana News
        </Link>
        <p className="newspaper-kicker mt-3">
          Markets · Technology · The Solana ecosystem
        </p>
      </header>
      {(error || (data as { stale?: boolean }).stale) && (
        <p role="status" className="my-4 border border-current p-3 text-sm">
          This edition is delayed. Showing the last available feed.
        </p>
      )}
      {params.get("story") && !selected ? (
        <div className="py-12">
          <h1 className="text-3xl font-bold">
            This story is no longer in the current edition.
          </h1>
          <p className="my-4 leading-7">
            The live feed rotates. Choose another headline from the current
            edition.
          </p>
          <Link href="/news" className="underline">
            Read today’s edition
          </Link>
        </div>
      ) : selected ? (
        <article className="mx-auto flex max-w-4xl flex-col gap-6 py-8">
          <Link
            href="/news"
            className="inline-flex min-h-10 items-center gap-2 text-sm"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to the edition
          </Link>
          <p className="newspaper-kicker">
            {selected.source} ·{" "}
            {new Date(selected.publishedAt).toLocaleString("en-US", {
              timeZone: "UTC",
              timeZoneName: "short",
            })}
            {selected.author ? ` · ${selected.author}` : ""}
          </p>
          <h1 className="text-3xl font-bold leading-tight md:text-5xl">
            {selected.title}
          </h1>
          {selected.thumb && (
            <figure>
              <img
                src={selected.thumb}
                alt=""
                className="max-h-[420px] w-full object-cover grayscale"
                referrerPolicy="no-referrer"
              />
              <figcaption className="newspaper-kicker mt-2">
                Image supplied in the CoinGecko news feed · {selected.source}
              </figcaption>
            </figure>
          )}
          <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_220px]">
            <div className="flex flex-col gap-5 text-base leading-8">
              <h2 className="text-2xl font-bold">The briefing</h2>
              {selected.description ? (
                <p>{selected.description}</p>
              ) : (
                <p>
                  {selected.source} published the headline above. CoinGecko
                  supplied its title, author, publication time, and source link.
                  The feed does not include the publisher’s full article.
                </p>
              )}
              <h2 className="text-2xl font-bold">What to check next</h2>
              <p>
                This is a news signal, not evidence that the story caused a
                token’s price to move. Compare the asset’s price history,
                trading activity, and pool reserves before drawing a market
                conclusion.
              </p>
              <p className="border-t border-current/20 pt-4 text-sm italic">
                Control context is written from the available metadata. It is
                not a reproduction of the publisher’s reporting.
              </p>
            </div>
            <aside className="flex flex-col gap-4 border-t border-current/20 pt-5 md:border-l md:border-t-0 md:pl-5">
              <h2 className="text-xl font-bold">Your research desk</h2>
              <Link href="/discover" className="underline">
                Explore Solana markets
              </Link>
              <Link href="/token" className="underline">
                Inspect price and activity
              </Link>
              <Link href="/narratives" className="underline">
                See sector rotation
              </Link>
              {/^https?:\/\//.test(selected.url) && (
                <a
                  href={selected.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 text-sm underline"
                >
                  Original reporting at {selected.source} ↗
                </a>
              )}
            </aside>
          </div>
        </article>
      ) : (
        <>
          <div className="my-6 border-b border-current/30 pb-4">
            <h1 className="text-3xl font-bold">The market, in focus.</h1>
            <p className="mt-2 text-sm leading-6">
              Solana-related headlines first, followed by wider crypto coverage.
              Open any story to read its in-app briefing.
            </p>
          </div>
          {data.articles.length ? (
            <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <Section article={data.articles[0]} lead />
              <div className="flex flex-col gap-6 lg:border-l lg:border-current/20 lg:pl-6">
                {data.articles.slice(1, 4).map((article) => (
                  <Section key={article.url} article={article} />
                ))}
              </div>
              <div className="grid gap-6 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-3">
                {data.articles.slice(4, 16).map((article) => (
                  <Section key={article.url} article={article} />
                ))}
              </div>
            </div>
          ) : (
            <p className="py-12">
              No headlines in this edition yet. The feed checks automatically.
            </p>
          )}
        </>
      )}
      <footer className="newspaper-kicker mt-8 flex flex-wrap justify-between gap-3 border-t-4 border-double border-current pt-4">
        <span>Solana News / Control</span>
        <span>
          Headlines and metadata via CoinGecko · Sources credited per story
        </span>
      </footer>
    </section>
  );
}
