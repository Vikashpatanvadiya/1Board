# Control on Vercel

The project uses Node 24 and Next.js 15.5.29. `vercel.json` runs
`npm run build:vercel`: configuration and a temporary Redis write/read/delete
probe must pass before the production build proceeds. No probe prints secrets.

## Environment

Set Production variables in Vercel, not in committed files:

- `COINGECKO_API_KEY` and `COINGECKO_PLAN` (`demo` or `pro`).
- `KV_REST_API_URL` and `KV_REST_API_TOKEN`: Upstash Redis REST credentials.
- `CRON_SECRET`: a unique random secret, at least 32 characters.
- `NEXT_PUBLIC_SITE_URL`: the public HTTPS origin. When omitted, Vercel's
  `VERCEL_PROJECT_PRODUCTION_URL` supplies the canonical origin automatically.

The Upstash marketplace integration injects the KV variable names used here.
Use a separate Redis database for Preview environments; do not point preview
collectors at production history. Preview builds need their own CoinGecko key,
cron secret, and KV variables to pass the same readiness checks.

Optional RPC variables enable wallet and Solana Action operations. Browser RPC
URLs (`NEXT_PUBLIC_SOLANA_RPC`) are public, so use origin restrictions with the
provider. No server-only key should use a `NEXT_PUBLIC_` prefix.

## Runtime behavior

- Durable cohorts, narrative history, reports and module snapshots use Redis.
  CoinGecko's disk cache uses `/tmp`, which is disposable and instance-local.
- Bundled `data/snapshots` JSON is a dated fallback, not writable storage.
  Existing freshness handling labels fallback responses stale.
- Survival and narrative computations use owner-specific Redis leases to avoid
  concurrent history overwrites. The lease lasts five minutes; collector cron
  functions have a 60-second limit. Do not increase writer duration beyond the
  lease without adding lease renewal. Failed unlocks expire automatically.
- Rate limiting, queues and request coalescing remain process-local. Multiple
  serverless instances can collectively exceed the upstream rate limit; shared
  history locks do not provide a distributed CoinGecko rate limiter.
- Server-funded media inference is disabled on Vercel until authenticated usage
  budgets exist. Browser PNG/video exports do not require a provider key.
- Missing cron credentials fail closed on hosted/production runtimes.

## Hobby schedules

Each of the six collectors runs once daily (UTC); Hobby execution can occur
within its scheduled hour. Prices and other active dashboard modules still poll
through their API routes; these daily jobs are not an every-second data feed.
Low traffic means the survival study has coarser checkpoints, and may miss pools
between captures. Higher sampling frequency requires another scheduler or plan.

See [Vercel cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing) and
[Upstash integration](https://upstash.com/docs/redis/howto/vercelintegration).

## Verification and release

1. Use Node 24, run `npm ci`, `npm run typecheck`, and `npm test`.
2. Pull production env only to a git-ignored local file if needed; never upload
   local environment files. `.vercelignore` excludes `.env*`, caches and tests.
3. Run the deployment preflight with production values and `--verify-storage`.
4. Deploy using the linked Vercel project after the checks pass.
5. Check `/`, `/dashboard`, `/discover`, `/news`, a known `/coins/solana` page,
   token details, and an embed. Verify fallback timestamps and unauthorized cron
   responses. Trigger an authorized collector once and confirm durable writes.

The production audit after the framework/PostCSS updates has no high or critical
advisories. Moderate advisories remain in the Solana dependency chain; do not use
`npm audit fix --force`, which proposes incompatible package changes.
