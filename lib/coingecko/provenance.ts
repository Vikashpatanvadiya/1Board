import { AsyncLocalStorage } from "node:async_hooks";
export interface SourceRead { endpoint: string; fetchedAt: string; cached: boolean; stale: boolean }
const context = new AsyncLocalStorage<SourceRead[]>();
export function sourceMetadata() {
  const reads = context.getStore();
  if (!reads?.length) return null;
  return { dataAsOf: reads.map(read => read.fetchedAt).sort()[0], stale: reads.some(read => read.stale), cacheUsed: reads.some(read => read.cached) };
}
export function recordSource(read: SourceRead) { context.getStore()?.push(read); }
export async function captureSources<T>(run: () => Promise<T>) {
  const reads: SourceRead[] = [];
  const value = await context.run(reads, run);
  return { value, reads };
}
