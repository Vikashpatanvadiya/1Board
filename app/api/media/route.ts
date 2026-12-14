import { NextRequest, NextResponse } from "next/server";
import { readRecap } from "@/lib/analytics/recap";
import {
  mediaConfigured,
  generationRequest,
  providerRequest,
  signMediaJob,
  verifyMediaJob,
  safeMediaUrl,
} from "@/lib/media/open-higgsfield";
export const dynamic = "force-dynamic";
const recent = new Map<string, { at: number; promise: Promise<Response> }>();
function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
export async function GET(req: NextRequest) {
  if (!req.nextUrl.searchParams.has("job"))
    return json({
      configured: mediaConfigured(),
      models: [
        { kind: "image", label: "Z-Image Turbo" },
        { kind: "video", label: "Wan 2.6 · 5 seconds" },
      ],
    });
  try {
    const id = verifyMediaJob(req.nextUrl.searchParams.get("job")!);
    const data = await providerRequest(
      `requests/${encodeURIComponent(id)}/status`,
    );
    const image = Array.isArray(data.images)
      ? safeMediaUrl((data.images[0] as { url?: unknown })?.url)
      : null;
    const video =
      data.video && typeof data.video === "object"
        ? safeMediaUrl((data.video as { url?: unknown }).url)
        : null;
    const status =
      typeof data.status === "string" ? data.status.toLowerCase() : "unknown";
    return json({
      status,
      image,
      video,
      error: data.error
        ? "The provider could not complete this generation."
        : null,
    });
  } catch (error) {
    return json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not check generation.",
      },
      400,
    );
  }
}
export async function POST(req: NextRequest) {
  if (req.headers.get("origin") !== req.nextUrl.origin)
    return json({ error: "Cross-origin generation is not allowed." }, 403);
  if (!mediaConfigured())
    return json(
      {
        error:
          "Provider generation is not configured. Local video and PNG exports are available.",
      },
      503,
    );
  let body: unknown;
  try {
    if (Number(req.headers.get("content-length") ?? 0) > 4000)
      return json({ error: "Request too large." }, 413);
    body = await req.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const input = body as { date?: unknown; kind?: unknown; confirmed?: unknown };
  if (
    !input ||
    typeof input.date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(input.date) ||
    !["image", "video"].includes(String(input.kind)) ||
    input.confirmed !== true
  )
    return json(
      { error: "Choose a stored recap and confirm provider usage." },
      400,
    );
  const kind = input.kind as "image" | "video";
  const recap = await readRecap(input.date);
  if (!recap) return json({ error: "No stored recap for this date." }, 404);
  // One provider submission per recap/kind/minute within this process. Never retry a paid POST.
  const key = `${input.date}:${kind}`;
  const existing = recent.get(key);
  if (existing && Date.now() - existing.at < 60000)
    return (await existing.promise).clone();
  const promise = (async () => {
    try {
      const request = generationRequest(
        kind,
        `Create a restrained cinematic editorial ${kind} for a Solana market briefing dated ${recap.date}. Warm dark background, orange technical accents, abstract market infrastructure. No text, numbers, logos, coins with brand marks, claims, or simulated charts. This is illustrative background artwork only; factual data will be composed separately by Control.`,
      );
      const result = await providerRequest(request.path, request.body);
      if (typeof result.request_id !== "string" || !result.request_id)
        throw new Error("Provider did not return a job ID.");
      return json({
        job: signMediaJob(result.request_id),
        status: "queued",
        kind,
        illustrative: true,
      });
    } catch (error) {
      return json(
        {
          error: error instanceof Error ? error.message : "Generation failed.",
        },
        502,
      );
    }
  })();
  recent.set(key, { at: Date.now(), promise });
  if (recent.size > 100) recent.delete(recent.keys().next().value!);
  return (await promise).clone();
}
