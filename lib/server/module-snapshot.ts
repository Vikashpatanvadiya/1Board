import { readSnapshot, writeSnapshot } from "@/lib/store";
import { captureSources } from "@/lib/coingecko/provenance";
import { sourceTime } from "@/lib/freshness";
import { liveRefresh } from "./live-refresh";

type Metadata = { dataAsOf: string | null; refreshCompletedAt: string; stale: boolean; persistence?: "stored" | "memory-only"; refreshError?: string };
type IO = { read: (key: string) => Promise<unknown>; write: (key: string, value: unknown) => Promise<boolean>; now: () => number };

export function createModuleSnapshots(io: IO) {
  const memory = new Map<string, object & Metadata>();
  return async function load<T extends object>(key: string, seconds: number, compute: () => Promise<T>): Promise<T & Metadata> {
    const fresh = (value: (T & Metadata) | null | undefined) => {
      const age = io.now() - Date.parse(value?.refreshCompletedAt ?? "");
      return value && !value.stale && age >= 0 && age < seconds * 1000;
    };
    const existing = memory.get(key) as T & Metadata | undefined;
    if (fresh(existing)) return existing!;
    let disk: (T & Metadata) | null = null;
    try { disk = await io.read(key) as T & Metadata | null; } catch { /* Memory remains usable during storage outages. */ }
    const ram = memory.get(key) as T & Metadata | undefined;
    const cached = ram && (!disk || Date.parse(ram.refreshCompletedAt) >= (Date.parse(disk.refreshCompletedAt) || 0)) ? ram : disk;
    if (fresh(cached)) return cached!;
    try {
      return await liveRefresh(`module:${key}`, async () => {
        const { value, reads } = await captureSources(compute);
        const payload: T & Metadata = {
          ...value,
          dataAsOf: reads.length ? reads.map(read => read.fetchedAt).sort()[0] : sourceTime(value),
          refreshCompletedAt: new Date(io.now()).toISOString(),
          stale: reads.some(read => read.stale) || (value as { stale?: boolean }).stale === true,
          persistence: "stored",
        };
        let stored = false;
        try { stored = await io.write(key, payload); } catch { /* Serve the new reading from memory. */ }
        if (!stored) payload.persistence = "memory-only";
        memory.set(key, payload);
        if (memory.size > 100) memory.delete(memory.keys().next().value!);
        return payload;
      });
    } catch (error) {
      if (!cached) throw error;
      return { ...cached, dataAsOf: sourceTime(cached), stale: true, refreshError: "Upstream refresh unavailable; showing the last successful reading." };
    }
  };
}
export const loadModuleSnapshot = createModuleSnapshots({ read: readSnapshot, write: writeSnapshot, now: Date.now });
