/**
 * Snapshot-first data serving.
 *
 * Page views never trigger a collector run on the critical path unless the
 * snapshot is missing — on the Demo plan's 10k/month budget, a route that
 * refreshed on every request would exhaust the quota in hours.
 */
import { readSnapshot, writeSnapshot } from "@/lib/store";

export type Served<T> = {
  data: T;
  capturedAt: string;
  stale: boolean;
  /** True when this response came from a live API call rather than a snapshot. */
  refreshed: boolean;
};

export async function serveSnapshot<T>(
  name: string,
  maxAgeSeconds: number,
  refresh: () => Promise<T>
): Promise<Served<T>> {
  const existing = await readSnapshot<{ capturedAt: string; data: T }>(name);

  const ageOf = (iso: string) => (Date.now() - Date.parse(iso)) / 1000;
  const fresh = existing && ageOf(existing.capturedAt) < maxAgeSeconds;

  if (existing && fresh) {
    return {
      data: existing.data,
      capturedAt: existing.capturedAt,
      stale: false,
      refreshed: false,
    };
  }

  try {
    const data = await refresh();
    const capturedAt = new Date().toISOString();
    await writeSnapshot(name, { capturedAt, data });
    return { data, capturedAt, stale: false, refreshed: true };
  } catch (err) {
    if (existing) {
      // A known-stale snapshot beats an error page, as long as the UI says how
      // old it is.
      return {
        data: existing.data,
        capturedAt: existing.capturedAt,
        stale: true,
        refreshed: false,
      };
    }
    throw err;
  }
}
