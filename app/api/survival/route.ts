import { NextResponse } from "next/server";
import {
  computeSurvival,
  getDexNames,
  loadRegistry,
  readSurvival,
  runSurvivalCollector,
} from "@/lib/analytics/survival";
import { hasApiKey } from "@/lib/coingecko/client";

import { liveRefresh } from "@/lib/server/live-refresh";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const stored = await readSurvival();
    if (stored) {
      if (hasApiKey() && Date.now() - Date.parse(stored.meta.capturedAt) > 300_000) {
        try {
          await liveRefresh("survival-collector", () => runSurvivalCollector({ capturePages: 1, maxCheckpointCalls: 2 }));
          return NextResponse.json(await readSurvival());
        } catch { return NextResponse.json(stored); }
      }
      return NextResponse.json(stored);
    }

    // A missing snapshot can still be reconstructed from the registry.
    const registry = await loadRegistry();
    if (Object.keys(registry.pools).length > 0) {
      const payload = await computeSurvival(registry, await getDexNames());
      return NextResponse.json(payload);
    }

    if (!hasApiKey()) {
      return NextResponse.json(
        {
          error: "no_api_key",
          message:
            "No cohort snapshot found and COINGECKO_API_KEY is unset. See README — add a key, then run `npm run collect`.",
        },
        { status: 503 }
      );
    }

    // Cold start: bootstrap the registry so the page has something real.
    await runSurvivalCollector({ capturePages: 2, maxCheckpointCalls: 2 });
    const payload = await readSurvival();
    return NextResponse.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    return NextResponse.json({ error: "upstream", message }, { status: 502 });
  }
}
