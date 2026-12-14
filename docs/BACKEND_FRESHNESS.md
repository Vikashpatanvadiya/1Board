# Data freshness contract

The price strip is independent of module data. A working ticker does not prove that the page below it has refreshed. Module status shows the oldest underlying fetch time, the automatic check cadence, and delayed or memory-only states. `refreshCompletedAt` records a successful computation; `dataAsOf` records source freshness. Neither is an exchange tick timestamp.

| Surface | Browser check while visible | Server refresh / upstream cache |
| --- | --- | --- |
| Price strip | 30s Pro / 120s Demo | Same; CoinGecko markets |
| Field Note and survival overview | 30s | Collector at most once per 300s; one new-pools page and up to two checkpoint batches |
| Narratives | 60s | 60s module; markets 30s Pro / 120s Demo |
| Treasury | 60s | 60s valuations; filings retain their slower endpoint cache |
| Market intelligence, news, new listings, global DeFi | 60s | 300s module; other upstream series can have longer documented endpoint TTLs |
| Trending | 60s | 120s module |
| Top movers | 60s | 60s module; 60s Pro / 120s Demo upstream |
| Radar | 30s | 60s module; re-fetches up to 200 tracked pools in batches of 30 |
| Token terminal | 30s | Token route and individual upstream caches apply |
| Holder data | 60s | 300s module |
| Coin details and charts | 60s | Chart/detail caches capped at 60s Pro / 120s Demo |
| Live trades | 10s, unless paused | 10s upstream cache |
| Discovery | 120s after first search | Reuses applied filters; 120s megafilter cache |
| Watchlist | 60s after watches load | Same token API; stale results cannot replace comparison baselines |
| Recaps and shareable reports | Historical / explicitly generated | Recorded captures remain dated; automatic checks do not rewrite history |

## Failure and concurrency behavior

- Shared module snapshots deduplicate concurrent computations in one server process. Expired modules refresh on the next request, without restarting the server or running a manual collector.
- CoinGecko requests share an in-process queue, endpoint cache, single-flight requests, SDK retries, and a 30s failure cooldown. Refresh frequency is bounded by cache policy and the configured plan; polling is not a promise that upstream published new data.
- Failed module refreshes retain the last successful reading, its original source timestamp, and `stale: true`. No snapshot means an HTTP error, not fabricated zero values. Explicit stale flags from derived data are retained.
- If a module cannot persist a new reading, it remains available in bounded process memory and reports `persistence: "memory-only"`. A restart loses that reading. KV reads time out after 10s and can fall back to local snapshots; KV write failures are exposed through persistence status.
- Snapshot writes use temporary files and atomic rename. Cohort collection requires successful registry persistence. Collection and narrative computation have process-local locks to prevent overlapping API/cron writes in the same process.
- Treasury value and P&L use reported units multiplied by current CoinGecko spot. Missing spot prices fail the refresh; absent cost basis remains unknown. Filed units are not live on-chain balances.
- Radar reserves come from current CoinGecko pool reads rather than checkpoint history. Pools missing from the latest response show unknown reserves. Unknown holder concentration does not pass the low-concentration filter.

## Limits

There is no continuous background collection when the app and collector are both stopped. Browser polling pauses in hidden/offline tabs. Keep the existing authorized collector schedule for longitudinal observations between visits; missed checkpoints cannot be reconstructed by changing timestamps. Field Note statistics change only when new eligible observations accrue.

Locks and the outbound queue are process-local, not a distributed rate limiter or distributed registry transaction. Multiple server replicas need a shared lock / job owner before concurrent collectors are safe. Demo plans may exhaust their call budget with many active modules, especially Radar's batch reads; the existing usage panel remains the budget reference. There is no guarantee of one new datapoint per second.
