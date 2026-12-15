import { createHmac, timingSafeEqual } from "node:crypto";
/** Interoperability adapter, independently implemented from the public OpenHiggsfield protocol.
 * https://github.com/wide-trace/open-higgsfield (platform.ts / catalog defaults)
 * Never forwards browser-supplied hosts, credentials, model paths, or status URLs.
 */
export function mediaConfigured() {
  // Public hosting has no authenticated generation budget yet. Local PNG/video
  // exports remain available without exposing server-funded inference credits.
  if (process.env.VERCEL) return false;
  return Boolean(
    process.env.HF_API_BASE_URL && process.env.OPEN_HIGGSFIELD_API_KEY,
  );
}
export function generationRequest(kind: "image" | "video", prompt: string) {
  return {
    path: kind === "image" ? "z-image/turbo" : "wan/v2.6/text-to-video",
    body: {
      prompt,
      aspect_ratio: "16:9",
      resolution: kind === "image" ? "1k" : "720p",
      ...(kind === "video" ? { duration: 5 } : {}),
    },
  };
}
export async function providerRequest(
  path: string,
  body?: unknown,
  send: typeof fetch = fetch,
): Promise<Record<string, unknown>> {
  if (!mediaConfigured())
    throw new Error(
      "Configure HF_API_BASE_URL and OPEN_HIGGSFIELD_API_KEY to enable provider generation.",
    );
  const base = new URL(process.env.HF_API_BASE_URL!);
  if (base.protocol !== "https:")
    throw new Error("The media provider URL must use HTTPS.");
  const response = await send(`${base.toString().replace(/\/$/, "")}/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Key ${process.env.OPEN_HIGGSFIELD_API_KEY}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(25000),
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error(
      `Media provider returned HTTP ${response.status}. No automatic resubmission was made.`,
    );
  const data: unknown = await response.json();
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw new Error("Invalid media provider response.");
  return data as Record<string, unknown>;
}
function secret() {
  const key = process.env.OPEN_HIGGSFIELD_API_KEY;
  if (!key) throw new Error("Media provider key missing.");
  return key;
}
export function signMediaJob(requestId: string, now = Date.now()) {
  const payload = Buffer.from(
    JSON.stringify({ requestId, expires: now + 600000 }),
  ).toString("base64url");
  return `${payload}.${createHmac("sha256", secret()).update(payload).digest("base64url")}`;
}
export function verifyMediaJob(token: string, now = Date.now()): string {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) throw new Error("Invalid media job.");
  const expected = createHmac("sha256", secret()).update(payload).digest();
  const actual = Buffer.from(signature, "base64url");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
    throw new Error("Invalid media job.");
  const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
    requestId?: unknown;
    expires?: unknown;
  };
  if (
    typeof data.requestId !== "string" ||
    data.requestId.length > 200 ||
    typeof data.expires !== "number" ||
    data.expires < now
  )
    throw new Error("Media job expired.");
  return data.requestId;
}
export function safeMediaUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}
