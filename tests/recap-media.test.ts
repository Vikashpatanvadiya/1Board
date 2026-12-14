import { it } from "node:test";
import { strict as assert } from "node:assert";
import {
  generationRequest,
  signMediaJob,
  verifyMediaJob,
  safeMediaUrl,
  providerRequest,
} from "../lib/media/open-higgsfield";
import {
  recapScenes,
  splitXPosts,
  recapCaptions,
} from "../lib/media/recap-story";
import { compactChartPrice } from "../lib/chart-precision";
import type { Recap } from "../lib/types";
const recap: Recap = {
  date: "2026-12-06",
  capturedAt: "2026-12-06T12:00:00Z",
  solPrice: 100,
  solChange24h: -2,
  solMarketCap: 1000000000,
  globalMarketCap: 100000000000,
  globalMarketCapChange24h: 1,
  solDominancePct: 1,
  trackedUniverseMarketCap: 100,
  gainers: [],
  losers: [],
  newPools: [],
  videoScript: [],
  xThread: [],
  generator: "test",
};
it("builds scenes solely from captured recap facts and omits nonexistent movers", () => {
  const scenes = recapScenes(recap);
  assert.equal(scenes.length, 4);
  assert.ok(scenes.some((scene) => scene.value === "$100.00"));
  assert.ok(!scenes.some((scene) => scene.title.includes("gainer")));
  assert.ok(scenes.at(-1)!.caption.includes(recap.capturedAt));
  const srt = recapCaptions(scenes, 60);
  assert.ok(srt.includes("00:00:45,000 --> 00:01:00,000"));
  assert.ok(srt.includes("Data by CoinGecko"));
});
it("splits X drafts without dropping words or exceeding the character limit", () => {
  const input = Array.from({ length: 200 }, (_, index) => `word${index}`).join(
    " ",
  );
  const parts = splitXPosts([input]);
  assert.ok(parts.every((text) => Array.from(text).length <= 270));
  assert.equal(parts.join(" "), input);
  assert.equal(splitXPosts(["x".repeat(600)]).join(""), "x".repeat(600));
});
it("uses the verified OpenHiggsfield model paths and settings", () => {
  assert.deepEqual(generationRequest("image", "art"), {
    path: "z-image/turbo",
    body: { prompt: "art", aspect_ratio: "16:9", resolution: "1k" },
  });
  assert.equal(generationRequest("video", "art").body.duration, 5);
});
it("signs jobs, rejects tampering/expiry, and accepts only HTTPS media URLs", () => {
  const old = process.env.OPEN_HIGGSFIELD_API_KEY;
  process.env.OPEN_HIGGSFIELD_API_KEY = "test-only";
  try {
    const token = signMediaJob("request-id", 1000);
    assert.equal(verifyMediaJob(token, 2000), "request-id");
    assert.throws(() => verifyMediaJob(token, 602000));
    assert.throws(() => verifyMediaJob(`${token}x`, 2000));
    assert.equal(safeMediaUrl("javascript:alert(1)"), null);
    assert.equal(
      safeMediaUrl("https://example.com/clip.mp4"),
      "https://example.com/clip.mp4",
    );
  } finally {
    if (old === undefined) delete process.env.OPEN_HIGGSFIELD_API_KEY;
    else process.env.OPEN_HIGGSFIELD_API_KEY = old;
  }
});
it("forwards a provider call once with server credentials and does not retry a paid POST", async () => {
  const oldKey = process.env.OPEN_HIGGSFIELD_API_KEY,
    oldBase = process.env.HF_API_BASE_URL;
  process.env.OPEN_HIGGSFIELD_API_KEY = "test-secret";
  process.env.HF_API_BASE_URL = "https://provider.example";
  let calls = 0;
  try {
    await assert.rejects(
      providerRequest(
        "z-image/turbo",
        { prompt: "art" },
        async (input, init) => {
          calls++;
          assert.equal(String(input), "https://provider.example/z-image/turbo");
          assert.equal(
            new Headers(init?.headers).get("Authorization"),
            "Key test-secret",
          );
          return new Response("{}", { status: 429 });
        },
      ),
      /HTTP 429/,
    );
    assert.equal(calls, 1);
  } finally {
    if (oldKey === undefined) delete process.env.OPEN_HIGGSFIELD_API_KEY;
    else process.env.OPEN_HIGGSFIELD_API_KEY = oldKey;
    if (oldBase === undefined) delete process.env.HF_API_BASE_URL;
    else process.env.HF_API_BASE_URL = oldBase;
  }
});
it("formats tiny prices into bounded axis labels without displaying a false zero", () => {
  const label = compactChartPrice(1.136e-9);
  assert.equal(label, "1.136e-9");
  assert.ok(label.length < 13);
  assert.equal(compactChartPrice(NaN), "—");
});
