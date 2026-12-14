/** Coalesce requests in this server process and cool down failed refreshes. */
const pending = new Map<string, Promise<unknown>>();
const failedAt = new Map<string, number>();
export async function liveRefresh<T>(key: string, refresh: () => Promise<T>): Promise<T> {
  const existing = pending.get(key);
  if (existing) return existing as Promise<T>;
  if (Date.now() - (failedAt.get(key) ?? 0) < 30_000) throw new Error("Refresh cooling down after an upstream failure.");
  const task = refresh().then(value => { failedAt.delete(key); return value; }).catch(error => {
    failedAt.set(key, Date.now());
    if (failedAt.size > 500) failedAt.delete(failedAt.keys().next().value!);
    throw error;
  }).finally(() => pending.delete(key));
  pending.set(key, task);
  return task;
}
