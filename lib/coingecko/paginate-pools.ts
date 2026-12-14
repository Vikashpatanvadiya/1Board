import type { CgPoolList } from "./types";
export async function collectPoolPages(maxPages: number, pageOf: (page: number) => Promise<CgPoolList>) {
  const seen = new Set<string>();
  const all: CgPoolList["data"] = [];
  let pagesFetched = 0;
  let reason = "page_limit";
  let complete = false;
  for (let page = 1; page <= maxPages; page++) {
    let result: CgPoolList;
    try { result = await pageOf(page); pagesFetched++; }
    catch (error) { if (page === 1) throw error; reason = "upstream_failure"; break; }
    for (const pool of result.data) {
      const address = pool.attributes.address;
      if (address && !seen.has(address)) { seen.add(address); all.push(pool); }
    }
    if (result.data.length < 20) { complete = true; reason = "end_of_results"; break; }
  }
  return { data: all, coverage: { complete, reason, pagesFetched } };
}
