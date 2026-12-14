import { it } from "node:test";
import { strict as assert } from "node:assert";
import { liveRefresh } from "../lib/server/live-refresh";

it("shares concurrent refreshes and permits later new readings", async () => {
  let calls = 0;
  const run = async () => { calls++; await new Promise(resolve => setTimeout(resolve, 5)); return calls; };
  const readings = await Promise.all([liveRefresh("test-shared", run), liveRefresh("test-shared", run), liveRefresh("test-shared", run)]);
  assert.deepEqual(readings, [1, 1, 1]);
  assert.equal(await liveRefresh("test-shared", run), 2);
});
it("cools down failures without retry storms", async () => {
  let calls = 0;
  const fail = async () => { calls++; throw new Error("upstream"); };
  await assert.rejects(liveRefresh("test-failure", fail));
  await assert.rejects(liveRefresh("test-failure", fail), /cooling down/);
  assert.equal(calls, 1);
});
