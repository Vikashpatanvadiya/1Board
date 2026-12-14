# Control — Solana Market Intelligence

**Recap media and news:** stored recaps include local video/PNG/caption exports and X drafts. An optional OpenHiggsfield-compatible provider connector adds illustrative image/video generation using server credentials. `/news` opens credited CoinGecko briefings in an in-app Crypto News edition. See [media studio setup and limits](docs/MEDIA_STUDIO.md).

**Landing preview:** product links open inside the landing-page preview. Explicit workspace entry buttons open the dashboard. The dashboard offers an optional wallet welcome once per tab session; continuing without a wallet leaves all research tools available. Embedded previews skip wallet prompts and automatic wallet reconnection.

**Interface:** Control uses an original caret identity, self-hosted Geist fonts, shadcn/ui primitives, grouped navigation, a four-step research tour, and a searchable glossary with hover and tap explanations. The public landing page is `/`; the analytics overview is `/dashboard`. Explore markets in `/discover`, inspect them in `/token`, and track changes in `/watchlist`. Design tokens and reference attribution are in [brand.md](brand.md).

See the [review remediation checklist](docs/FIX_CHECKLIST.md) and [analytical scope and scoring version 2](docs/ANALYTICAL_SCOPE.md) for data-quality guarantees, coverage limits, and the screening methodology.

**Automatic updates:** dashboard views poll while visible and reconnect on focus. A shared CoinGecko market strip checks six assets every 30 seconds on Pro (120 seconds on Demo), displaying source age every second. Token Overview includes a recent-trades feed polling every 10 seconds with pause/resume. Charts poll each minute; token analysis expires after one minute; survival collection runs on demand when its last capture is over five minutes old. Identical in-flight API calls are shared within each server process and failures cool down for 30 seconds. Source update cadence still determines when numbers change. Historical cohort findings and dated recaps remain observations of their capture time.

**Token market history:** the Overview tab provides 24h / 7d / 30d / 90d candle and price-line charts using CoinGecko. Switch between aggregate coin history and the selected Solana pool's OHLCV. Pool candle volumes are actual interval volumes; aggregate coin candles do not substitute rolling 24h turnover for interval volume. TradingView Lightweight Charts renders the data locally.

**Solana Discovery:** `/discover` uses the new CoinGecko Coins Megafilter to screen listed Solana assets by market cap and turnover, then resolves their Solana mint for Exit Lab. Analyst access is required.

**Daily Watchlist:** save a mint and position size from Exit Lab or `/watchlist`. “Check all watches” compares each new reading with the previous distinct capture, highlighting capacity declines, threshold crossings, and changes in the strongest pool. Change calculations use only pools present in both captures. Up to ten watches and thirty readings per token are stored in the current browser. Stale responses never replace the baseline; visible watchlists check automatically every minute and do not send notifications after the tab closes.

**Liquidity Stress Lab:** open any token's Exit Lab, enter a position size, and simulate liquidity withdrawals, falling turnover, or the loss of a DEX. A clickable resilience map shows which scenarios still meet the screen, which venue remains strongest, and the position's reserve/turnover breakpoints. Download a JSON evidence bundle to reproduce the scenario. See the [winner comparison and feature rationale](docs/WINNER_COMPARISON.md).

The [hackathon first-place plan](HACKATHON_PLAN.md) tracks the judging criteria, submission deliverables, and remaining work. The new [Field Note](/field-note) turns the sampled pool-survival data into a shareable finding with its denominator, thresholds, capture time, and limitations beside the claim. This field-note feature was built during the December 2026 hackathon window.

The field note links to `/api/survival/evidence?checkpoint=7d`, which returns the individual observed pools behind the seven-day rates, both thresholds, exact counts, and a SHA-256 digest of the sorted observations. It does not claim an onchain anchor until one is actually verified.

**New trader research workflow — Exit Reality Lab.** Paste any Solana mint in the search bar, open its token page, and enter a position size in the first tab. The lab scans up to 200 CoinGecko-indexed pools and selects the venue with the highest screened capacity, using the smaller of 2% of reserves and 25% of trailing 24-hour volume. It reveals the top five pools by reserves so aggregate liquidity cannot hide fragmentation, and places the reading beside the sampled seven-day cohort. It produces a copyable dated evidence brief. The boundaries are screening assumptions, not slippage quotes or a prediction that an exit will fill. This is the separate feature developed during the December 2026 hackathon window.

Five views on Solana built on live [CoinGecko API](https://www.coingecko.com/en/api) data: launch survival, sector rotation, treasury cost basis, embeddable charts, and a daily recap generator.

The thing that makes it different is what it refuses to do. Every number shows the sample it came from, and anything the data cannot yet support is rendered as `accruing` rather than estimated, interpolated, or filled with a plausible-looking guess.

---

## What's in it

| Module | Question it answers | Key CoinGecko data |
|---|---|---|
| **Exit Reality Lab** | For a position size, how much of the deepest pool's reserves and 24h trading would it represent? Where is liquidity split across venues? | `onchain/networks/solana/tokens/{mint}/pools` |
| **Launchpad Survival Study** | How many new Solana pools still hold real liquidity after 1h / 6h / 24h / 7d / 30d, by launchpad? | `onchain/networks/solana/new_pools`, `pools/multi`, `pools/{addr}/ohlcv` |
| **Narrative Rotation Tracker** | Which Solana sectors are gaining and losing share of market cap? | `coins/markets` with multi-window price change |
| **Live Chart Embeds** | Drop-in charts for a newsletter that stay current after publishing | `coins/{id}/ohlc`, `coins/{id}/market_chart`, pool OHLCV |
| **Treasury Risk Tracker** | What did public companies pay for their SOL, and how far can it fall? | `companies/public_treasury/{solana,bitcoin,ethereum}` |
| **Daily Market Recap** | A dated recap with a 60-second video script and an X thread | `global`, `coins/markets`, the pool cohort registry |

---

## Quick start

```bash
git clone https://github.com/Vikashpatanvadiya/1Board.git && cd 1Board
npm install
cp .env.example .env.local      # add your CoinGecko key
npm run collect                 # fetch the first real snapshots (~9 API calls)
npm run dev
```

Open <http://localhost:3000>.

A free **Demo** key from the [CoinGecko developer dashboard](https://www.coingecko.com/en/developers/dashboard) is enough to refresh the data. The repository includes captured snapshots, so a clone can show the dated findings immediately; active modules refresh automatically through their API routes; `npm run collect` also updates longitudinal snapshots.

### Without a key

The app does not fall back to fake data. Without a key it can show committed snapshots, labeled with their capture time, but cannot refresh CoinGecko data. Modules without a snapshot show setup guidance.

---

## How CoinGecko API is used

CoinGecko supplies the analytical data. Holder analytics have no external fallback; deployer and token authority fields are unavailable where CoinGecko does not supply them. Solana RPC is used for wallet and transaction operations. See [data source audit](docs/DATA_SOURCE_AUDIT.md).

**Market data** — `/coins/markets` is called once with a curated list of Solana-native coin ids, returning price, market cap, volume and change at 1h / 24h / 7d / 14d / 30d plus 7-day sparklines. That single call drives the whole narratives module and the recap's movers.

**Sector rotation** — past market cap is reconstructed per coin as `mcap_now / (1 + pct/100)` for each window, then aggregated into sectors. This assumes circulating supply was unchanged over the window; the 24h point uses CoinGecko's own `market_cap_change_percentage_24h`, which needs no such assumption. Both facts are stated in the UI.

**Onchain / GeckoTerminal** — `onchain/networks/solana/new_pools` samples newly created pools; `pools/multi` re-reads up to 30 of them per call, which is the only reason cohort tracking fits in the Demo budget at all; `pools/{address}/ohlcv/{timeframe}` powers the pool drilldown and onchain chart embeds.

**Public treasuries** — `companies/public_treasury/solana`, `/bitcoin` and `/ethereum` give units held, aggregate entry value and share of supply for 200+ entities. `total_entry_value_usd` is the cost basis behind every break-even price on the treasury page.

**Budget** — `/key` is polled for the plan's real usage and shown in the header.

### API budget

The Demo plan allows **10,000 calls/month ≈ 333/day**. The client enforces this rather than hoping:

- a serialised rate limiter spaces calls to stay under 30/min
- two-layer cache (in-memory + disk under `.cache/`) with per-endpoint TTLs
- SDK-managed retries for transient API failures
- `staleOnError` serves the last good snapshot instead of an error page
- page views read snapshots; only the collector calls the API

At the shipped cron cadence the steady state is roughly:

| Collector | Cadence | Calls/day |
|---|---|---|
| survival (2 capture pages + ≤8 checkpoint batches) | hourly | ~240 |
| narratives | every 6h | ~4 |
| treasury | daily | ~4 |
| recap | daily | ~2 |
| **Total** | | **~250/day ≈ 7,500/month** |

### Upgrading to an Analyst key

Set `COINGECKO_PLAN=pro`. The SDK uses the Pro environment and key. The survival collector still uses forward sampling; it does not call megafilter.

---

## How Solana is used

**Onchain data.** The survival study is built entirely on Solana DEX pool data — pool creation times, reserves, per-interval volume and trade counts across pump.fun, PumpSwap, Raydium, Meteora, Orca and the rest of the 40 indexed Solana DEXes.

**Wallet connect.** The treasury page reads a connected wallet's SOL balance directly from a Solana RPC node (`getBalance`) and places that position beside the public-company treasuries: how it ranks by size, and what spot price each company needs to reach break-even. The balance never leaves the browser and no transaction is requested.

**A Solana Action (Blink).** `/api/actions/survival` serves a Blink that writes the current survival reading — rate, sample size, liquidity floor, timestamp — into an SPL **Memo** instruction. The point is falsifiability: a survival statistic is only worth something if it was recorded *before* the cohort resolved, and a memo on Solana timestamps the claim in a way a dashboard screenshot cannot. Nothing moves but the network fee.

```bash
# the Action metadata
curl localhost:3000/api/actions/survival

# an unsigned, ready-to-sign transaction
curl -X POST localhost:3000/api/actions/survival \
  -H 'content-type: application/json' \
  -d '{"account":"<your pubkey>"}'
```

`/actions.json` is served for Blink discovery. Blink clients must reach the endpoint over the public internet, so the shareable link only resolves once deployed.

---

## Methodology, and what this does not claim

### The survival study is a sample, not a census

Solana mints roughly **40–50k new pools a day**. CoinGecko's `new_pools` feed returns 20 per page, and ten pages span about six minutes of block time. Reading every pool would cost millions of calls a month.

So the collector samples: it captures a window of new pools, records them in a registry, and then follows *those exact pools* forward, re-reading them in batches of 30 as each crosses an age checkpoint. Everything is reported as "of the pools we sampled", with the denominator shown next to every figure.

This has one honest consequence worth stating plainly: **7d and 30d survival can only be reported for pools that were already being tracked 7 and 30 days ago.** On a fresh install those cells read `accruing`, and they stay that way until real cohorts mature. They are never backfilled, estimated, or interpolated. Start the collector early:

```bash
./scripts/collect-loop.sh survival        # every 15 min
INTERVAL=3600 ./scripts/collect-loop.sh   # hourly, all collectors
```

`data/snapshots/` is the accumulated record and is safe to commit, so a clone shows the real curves gathered so far.

### Other deliberate limits

- **Sector definitions are editorial.** CoinGecko's `solana-ecosystem` category is topped by USDT, USDC, LINK and wrapped BTC — a naive share chart built on it would mostly measure stablecoin supply. Sectors here are an explicit inclusion list of Solana-native tokens in [`lib/sector-mapping.ts`](lib/sector-mapping.ts), with stablecoins, tokenised money-market funds, bridged majors and multi-chain assets excluded. Curated ids the API doesn't return are surfaced in the UI rather than silently dropped.
- **Treasury risk uses no equity data.** Comparing a company's valuation to its holdings needs share counts CoinGecko doesn't provide. Rather than mix in a second source or invent the number, risk is expressed as break-even price (`cost basis / units`) and the drawdown buffer to it — entirely from CoinGecko data. Companies reporting no entry value are marked **unknown** and excluded from P&L totals, not assumed to be at zero cost.
- **There is no purchase timeline.** The treasury endpoint reports aggregate holdings and entry value, not per-purchase history. The chart applies the current unit count to historical prices and says so, instead of fabricating purchase dates.
- **Recaps are not backfilled.** A recap is a point-in-time artefact. Only dates actually captured appear in the calendar; rebuilding a past day from today's prices would be fiction.
- **The recap copy is deterministic**, generated from the day's figures with no model call — same data in, same copy out. It states what moved and by how much, and never *why*. Attributing a price move to a partnership or a narrative is the failure mode of automated market commentary, and it is fabrication.

---

## Project layout

```
app/
  (dashboard)/        overview, survival, narratives, embeds, treasury, recap
  embed/[token]/      chromeless embeddable chart
  api/
    survival|narratives|treasury|recap|chart|usage   snapshot-backed data routes
    cron/*            collector endpoints (Vercel Cron)
    actions/survival  Solana Action (Blink)
  actions.json/       Blink discovery manifest
lib/
  coingecko/          client (rate limit, cache, backoff), typed endpoints
  analytics/          survival, narratives, treasury, recap, charts
  sector-mapping.ts   curated Solana sector definitions
  risk-score.ts       break-even and drawdown-buffer scoring
  store.ts            snapshot persistence (filesystem or Upstash KV)
components/
  solana/             wallet provider, balance hook, position panel, Blink share
  charts/ ui/ modules/
scripts/
  collect.ts          collector entry point
  collect-loop.sh     scheduling helper
data/snapshots/       accumulated record (committable)
```

## Scripts

```bash
npm run dev           # dev server
npm run build         # production build
npm run typecheck     # tsc --noEmit
npm run lint          # next lint
npm run collect       # run every collector
npm run collect survival narratives   # run specific ones
```

## Deploying

1. Push to GitHub and import into Vercel.
2. Set `COINGECKO_API_KEY`, `COINGECKO_PLAN`, `NEXT_PUBLIC_SITE_URL`, `CRON_SECRET`, and an RPC URL.
3. Vercel's filesystem is read-only at runtime, so set `KV_REST_API_URL` and `KV_REST_API_TOKEN` (Upstash) if you want cohorts to accumulate across deployments. Without KV the deployed app serves the snapshots committed in `data/snapshots/`.
4. The crons in `vercel.json` run the collectors on the cadence in the budget table above.

## Attribution

Market and onchain data by [CoinGecko](https://www.coingecko.com/en/api), attributed in the app header, the footer, and inside every embeddable iframe, per the [CoinGecko attribution guide](https://brand.coingecko.com/resources/attribution-guide).

Sector definitions, the survival methodology and the risk scoring are this project's own, and are documented in the UI next to the figures they produce.

Nothing here is investment advice.
