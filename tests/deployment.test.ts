import { it } from "node:test";
import assert from "node:assert/strict";
import { assertCronAuthorized } from "../lib/server/cron-auth";
import { withHistoryLock } from "../lib/server/history-lock";
import { mediaConfigured } from "../lib/media/open-higgsfield";

function env(values: Record<string, string | undefined>) {
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  const apply = (entries: typeof values) => Object.entries(entries).forEach(([key, value]) => {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  });
  apply(values);
  return () => apply(previous);
}

it("production collectors fail closed without a secret and reject incorrect tokens", () => {
  const restore = env({ VERCEL: "1", CRON_SECRET: undefined });
  try {
    assert.equal(assertCronAuthorized(new Request("https://control.example/api/cron/news"))?.status, 503);
    process.env.CRON_SECRET = "test-secret";
    assert.equal(assertCronAuthorized(new Request("https://control.example", { headers: { authorization: "Bearer wrong" } }))?.status, 401);
    assert.equal(assertCronAuthorized(new Request("https://control.example", { headers: { authorization: "Bearer test-secret" } })), null);
  } finally { restore(); }
});

it("hosted history rejects missing storage rather than writing ephemeral cohorts", async () => {
  const restore = env({ VERCEL: "1", KV_REST_API_URL: undefined, KV_REST_API_TOKEN: undefined });
  try { await assert.rejects(withHistoryLock("test", async () => "unreachable"), /not configured/); }
  finally { restore(); }
});

it("history contention does not run the writer or release another owner's lock", async () => {
  const restore = env({ KV_REST_API_URL: "https://redis.example", KV_REST_API_TOKEN: "secret" });
  let writes = 0, calls = 0;
  try {
    await assert.rejects(withHistoryLock("test", async () => { writes++; }, async () => {
      calls++; return Response.json({ result: null });
    }), /already running/);
    assert.equal(writes, 0); assert.equal(calls, 1);
  } finally { restore(); }
});

it("history releases its own lease even when computation fails", async () => {
  const restore = env({ KV_REST_API_URL: "https://redis.example", KV_REST_API_TOKEN: "secret" });
  const commands: (string | number)[][] = [];
  try {
    await assert.rejects(withHistoryLock("test", async () => { throw new Error("upstream failed"); }, async (_url, init) => {
      commands.push(JSON.parse(String(init?.body)));
      return Response.json({ result: commands.length === 1 ? "OK" : 1 });
    }), /upstream failed/);
    assert.deepEqual(commands[0].slice(3), ["NX", "EX", 300]);
    assert.equal(commands[1][0], "EVAL");
    assert.equal(commands[0][2], commands[1][4]);
  } finally { restore(); }
});

it("public hosting cannot spend provider generation credits", () => {
  const restore = env({ VERCEL: "1", HF_API_BASE_URL: "https://provider.example", OPEN_HIGGSFIELD_API_KEY: "secret" });
  try { assert.equal(mediaConfigured(), false); } finally { restore(); }
});
