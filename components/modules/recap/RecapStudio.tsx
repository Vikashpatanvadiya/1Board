"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Play,
  ImageIcon,
  Copy,
  Clapperboard,
  Square,
  ArrowUpRight,
} from "lucide-react";
import { Button } from "@/components/primitives/button";
import { Progress } from "@/components/primitives/progress";
import {
  recapScenes,
  splitXPosts,
  recapCaptions,
} from "@/lib/media/recap-story";
import { drawRecapScene, renderRecapVideo } from "@/lib/media/canvas-recap";
import type { Recap } from "@/lib/types";
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
type Job = {
  job: string;
  kind: "image" | "video";
  status: string;
  image?: string | null;
  video?: string | null;
};
export function RecapStudio({ recap }: { recap: Recap }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const abort = useRef<AbortController | null>(null);
  const [scene, setScene] = useState(0);
  const [seconds, setSeconds] = useState(30);
  const [vertical, setVertical] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [configured, setConfigured] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const scenes = useMemo(() => recapScenes(recap), [recap]);
  const [posts, setPosts] = useState(() => splitXPosts(recap.xThread));
  useEffect(() => {
    let active = true;
    fetch("/api/media", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (active) setConfigured(data.configured === true);
      })
      .catch(() => {});
    return () => {
      active = false;
      abort.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!rendering && canvas.current)
      document.fonts.ready.then(() => {
        if (canvas.current)
          drawRecapScene(canvas.current, scenes[scene], scene, scenes.length);
      });
  }, [scene, scenes, vertical, rendering]);
  useEffect(() => {
    if (
      !job ||
      ![
        "queued",
        "in_progress",
        "in_queue",
        "processing",
        "running",
        "pending",
      ].includes(job.status)
    )
      return;
    let active = true;
    const start = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      if (Date.now() - start > 600000) {
        setMessage(
          "Provider status timed out. Do not resubmit until you check your provider account.",
        );
        setJob((current) =>
          current ? { ...current, status: "timed_out" } : null,
        );
        return;
      }
      try {
        const res = await fetch(
          `/api/media?job=${encodeURIComponent(job!.job)}`,
          { signal: AbortSignal.timeout(30000), cache: "no-store" },
        );
        const result = await res.json();
        if (!active) return;
        if (!res.ok || result.error) {
          setMessage(result.error ?? "Provider status unavailable.");
          setJob((current) =>
            current ? { ...current, status: "failed" } : null,
          );
          return;
        }
        setJob((current) => (current ? { ...current, ...result } : null));
        if (
          [
            "queued",
            "in_progress",
            "in_queue",
            "processing",
            "running",
            "pending",
          ].includes(result.status)
        )
          timer = setTimeout(poll, 4000);
      } catch {
        if (active) {
          setMessage(
            "Could not check provider status. Your job may still be running; no resubmission was made.",
          );
          setJob((current) =>
            current ? { ...current, status: "status_unavailable" } : null,
          );
        }
      }
    }
    timer = setTimeout(poll, 4000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [job?.job, job?.status]);
  async function video() {
    if (!canvas.current) return;
    setRendering(true);
    setMessage("");
    setProgress(0);
    const controller = new AbortController();
    abort.current = controller;
    try {
      const blob = await renderRecapVideo(
        canvas.current,
        scenes,
        seconds,
        setProgress,
        controller.signal,
      );
      download(
        blob,
        `control-${recap.date}.${blob.type.includes("mp4") ? "mp4" : "webm"}`,
      );
      setMessage(
        "Video exported. It is silent; download the SRT captions for your editor.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Video export failed.",
      );
    } finally {
      setRendering(false);
    }
  }
  async function png() {
    if (!canvas.current) return;
    try {
      await document.fonts.ready;
      drawRecapScene(canvas.current, scenes[scene], scene, scenes.length);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.current!.toBlob(
          (value) =>
            value ? resolve(value) : reject(new Error("Image export failed.")),
          "image/png",
        ),
      );
      download(blob, `control-${recap.date}-scene-${scene + 1}.png`);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Image export failed.",
      );
    }
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Copied to clipboard.");
    } catch {
      setMessage(
        "Clipboard access is unavailable. Select and copy the text below.",
      );
    }
  }
  async function generate(kind: "image" | "video") {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: recap.date, kind, confirmed }),
        signal: AbortSignal.timeout(35000),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setJob(result);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Provider request failed.",
      );
    } finally {
      setPending(false);
    }
  }
  const running =
    !!job &&
    [
      "queued",
      "in_progress",
      "in_queue",
      "processing",
      "running",
      "pending",
    ].includes(job.status);
  return (
    <section
      className="control-card flex flex-col gap-6 p-5 md:p-6"
      aria-labelledby="recap-studio-title"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="control-eyebrow">Create / export / share</p>
          <h2 id="recap-studio-title" className="mt-2 text-2xl font-medium">
            The recap studio
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-fg-soft">
            Turn this recorded edition into a captioned visual story and
            ready-to-edit X posts. Numbers stay tied to {recap.date}.
          </p>
        </div>
        <Clapperboard aria-hidden="true" className="size-6 text-gold" />
      </header>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(260px,1fr)]">
        <div className="min-w-0">
          <canvas
            ref={canvas}
            width={vertical ? 720 : 1080}
            height={vertical ? 1280 : 608}
            aria-label={`Recap scene ${scene + 1}: ${scenes[scene].title}`}
            className={`w-full rounded-lg border border-line ${vertical ? "max-h-[520px] object-contain" : ""}`}
          />
          <div
            className="mt-3 flex flex-wrap gap-2"
            aria-label="Storyboard scenes"
          >
            {scenes.map((item, index) => (
              <button
                key={item.title}
                disabled={rendering}
                onClick={() => setScene(index)}
                aria-pressed={scene === index}
                className={`min-h-10 rounded-md border px-3 text-xs ${scene === index ? "border-gold text-gold" : "border-line text-fg-soft"}`}
              >
                {String(index + 1).padStart(2, "0")} {item.title}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <h3 className="font-medium">Export without a generation service</h3>
          <p className="text-sm leading-6 text-fg-soft">
            Render a silent video or PNG locally in your browser. No model API
            key or paid generation is needed.
          </p>
          <label className="flex items-center justify-between gap-3 text-sm">
            Video length
            <select
              disabled={rendering}
              value={seconds}
              onChange={(event) => setSeconds(Number(event.target.value))}
              className="min-h-10 rounded border border-line bg-panel px-3"
            >
              <option value={15}>15 seconds</option>
              <option value={30}>30 seconds</option>
              <option value={60}>60 seconds</option>
            </select>
          </label>
          <label className="flex min-h-10 items-center gap-3 text-sm">
            <input
              type="checkbox"
              disabled={rendering}
              checked={vertical}
              onChange={(event) => setVertical(event.target.checked)}
            />
            Portrait format · 9:16
          </label>
          <Button disabled={rendering} onClick={video}>
            <Play data-icon="inline-start" />
            {rendering
              ? `Rendering ${Math.round(progress * 100)}%`
              : "Render & download video"}
          </Button>
          {rendering && (
            <>
              <Progress
                value={progress * 100}
                aria-label="Video render progress"
              />
              <Button variant="outline" onClick={() => abort.current?.abort()}>
                <Square data-icon="inline-start" />
                Cancel export
              </Button>
              <p className="text-xs text-fg-faint">
                Keep this tab visible until the real-time export finishes.
              </p>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={rendering} onClick={png}>
              <ImageIcon data-icon="inline-start" />
              Download PNG
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                download(
                  new Blob([recapCaptions(scenes, seconds)], {
                    type: "text/plain",
                  }),
                  `control-${recap.date}.srt`,
                )
              }
            >
              <Download data-icon="inline-start" />
              Captions .srt
            </Button>
          </div>
        </div>
      </div>
      <details className="border-t border-line pt-4">
        <summary className="min-h-10 cursor-pointer text-sm font-medium">
          Optional AI image / video · OpenHiggsfield-compatible
        </summary>
        <p className="my-3 text-sm leading-6 text-fg-soft">
          Generate illustrative background artwork with Z-Image Turbo or a
          5-second Wan 2.6 clip. Generated artwork does not replace the verified
          recap or its charts. The open-source studio is free; provider
          generation may cost credits.
        </p>
        {configured ? (
          <>
            <label className="my-3 flex items-start gap-3 text-sm leading-6">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                className="mt-1"
              />
              I authorize this generation using the configured provider account
              and understand provider charges may apply.
            </label>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={!confirmed || pending || running}
                onClick={() => generate("image")}
              >
                Generate background image
              </Button>
              <Button
                variant="outline"
                disabled={!confirmed || pending || running}
                onClick={() => generate("video")}
              >
                Generate background clip
              </Button>
            </div>
          </>
        ) : (
          <p className="rounded-lg border border-line p-4 text-sm text-fg-soft">
            Provider is not connected. Configure HF_API_BASE_URL and
            OPEN_HIGGSFIELD_API_KEY on the server. Local exports above work now.
          </p>
        )}
        {job && (
          <p role="status" className="mt-4 text-sm text-fg-soft">
            Provider: {job.status.replaceAll("_", " ")}
          </p>
        )}
        {job?.image && (
          <a
            href={job.image}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm text-gold"
          >
            Open generated illustration
            <ArrowUpRight className="size-4" />
          </a>
        )}
        {job?.video && (
          <video
            controls
            src={job.video}
            className="mt-4 max-h-96 w-full rounded-lg"
          />
        )}
      </details>
      <div className="flex flex-col gap-4 border-t border-line pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-medium">Your X post drafts</h3>
          <Button
            variant="outline"
            onClick={() => copy(posts.join("\n\n---\n\n"))}
          >
            <Copy data-icon="inline-start" />
            Copy all posts
          </Button>
        </div>
        <p className="text-xs leading-6 text-fg-faint">
          Each draft is kept below 280 plain-text characters. Review in X before
          publishing; links and X’s weighted character rules can affect its
          final count. Nothing is posted automatically.
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          {posts.map((text, index) => (
            <article
              key={index}
              className="flex flex-col gap-4 rounded-lg border border-line bg-base p-4"
            >
              <div className="flex justify-between font-mono text-xs text-fg-faint">
                <span>
                  POST {index + 1} / {posts.length}
                </span>
                <span>{Array.from(text).length} chars</span>
              </div>
              <label className="sr-only" htmlFor={`x-draft-${index}`}>
                Edit X draft {index + 1}
              </label>
              <textarea
                id={`x-draft-${index}`}
                value={text}
                maxLength={270}
                rows={6}
                onChange={(event) =>
                  setPosts((current) =>
                    current.map((post, at) =>
                      at === index ? event.target.value : post,
                    ),
                  )
                }
                className="min-h-36 w-full resize-y rounded-md border border-line bg-panel p-3 text-sm leading-6 text-fg-soft"
              />
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" onClick={() => copy(text)}>
                  Copy
                </Button>
                <Button variant="outline" asChild>
                  <a
                    href={`https://x.com/intent/post?text=${encodeURIComponent(text)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Review in X<ArrowUpRight data-icon="inline-end" />
                  </a>
                </Button>
              </div>
            </article>
          ))}
        </div>
      </div>
      {message && (
        <p
          role="status"
          className="rounded-lg border border-line p-4 text-sm leading-6 text-fg-soft"
        >
          {message}
        </p>
      )}
      <p className="text-xs leading-6 text-fg-faint">
        OpenHiggsfield protocol reference:{" "}
        <a
          href="https://github.com/wide-trace/open-higgsfield"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          wide-trace/open-higgsfield
        </a>
        . Only the selected recap date is used for the provider’s illustrative
        prompt; API keys stay server-side.
      </p>
    </section>
  );
}
