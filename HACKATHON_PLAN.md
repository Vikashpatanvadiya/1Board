# Long Tail Analytics: first-place plan

Current as of 14 December 2026. Track: Analytics, Data & Media. Submission window: 1–15 December 2026. This is a competitive goal, not a guaranteed outcome.

## What could win

1. **One original, quotable finding with receipts.** Lead with the difference between retained pool liquidity and actual trading activity. Show the observed denominator, capture time, thresholds, and limitations next to the finding. This is the primary story; the dashboard is the evidence explorer.
2. **Reproducible longitudinal data.** Keep collecting the same pools through checkpoints. Audit cohort selection and observation timing; do not infer a 30-day rate from a younger cohort.
3. **A tool a writer would use next week.** Publish a stable field-note URL, embeddable charts, and copyable media with source attribution and links back to the underlying cohort.
4. **An effortless judge path.** The live URL opens on the finding, with one click to the data and one paste into the token terminal. The demo reproduces the story in under three minutes.
5. **Trustworthy presentation.** Correct collection labels, never fill missing cells, identify a stale snapshot, and show the methodology before anyone shares a claim.
6. **Meaningful Solana use.** The analysis uses Solana pool data; the token terminal resolves Solana mints and the Action can publish a dated claim to a Solana memo.
7. **Submission polish.** Public repo, live app, clear README, two to four current screenshots, accessible video, and explicit post-1-December work if the project predates the build window.

These are priorities inferred from the [track criteria](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data). The Colosseum Hall of Fame page did not expose a reliable winner list at review time; no feature is copied from an unverified winner.

## Required submission checklist

- [ ] Live app/demo link that works without a local API key
- [ ] Public GitHub repository
- [ ] Public demo video, three minutes maximum
- [ ] README setup instructions and `.env.example` with no real keys
- [ ] README sections explaining CoinGecko API use and Solana use
- [ ] Two to four screenshots or GIFs in README
- [ ] README describes the clearly separate feature built from 1 December if this was an existing project
- [ ] CoinGecko attribution wherever its data appears
- [ ] Submit one project in one track before the 15 December deadline
- [ ] Verify eligibility and no committed secrets or fabricated results

## Sequence before submission

1. Make the field note and survival data agree; remove the false megafilter label. **Done.**
2. Verify the latest snapshot and its underlying cohort registry against the claim. **Done on 14 December: premature seven-day observations excluded, then collector refreshed 313 pools with 180 valid seven-day observations.**
3. Put the finding on the first screen and record a real three-minute judge walkthrough: claim → denominator and method → one pool drilldown → shareable output. **First-screen finding done; video pending.**
4. Add screenshots and the post-1-December feature note to README. Run typecheck, tests, production build, and a browser walkthrough on desktop and mobile.
5. Publish the app and repo, test the public links in a private browser session, upload the video, then submit the URLs.

## Colosseum evidence translated into our backlog

Copilot research compared 180 published winners with a field of 11,259 projects. The result is a signal about recorded project patterns, not a causal recipe for winning.

### Adopt now

- **Survival × activity map — implemented.** Inspired by [YieldCompass](https://colosseum.com/projects/explore/yieldcompass): compare the two rates by launchpad with the denominator and thresholds attached to every point.
- **Evidence brief as a share object — implemented locally.** Inspired by [Wink](https://colosseum.com/projects/explore/wink): copy the dated finding and source URL, provide a social preview, and show the Solana Action. Public deployment is still needed for the Blink to resolve.
- **Freshness and provenance states.** Inspired by [Ionic](https://colosseum.com/projects/explore/ionic): make every result visibly one of live, recently captured, or archive snapshot. Keep historical cohort evidence separate from current pool observations.
- **Verifiable observations — implemented locally.** Inspired by [MAINDOCS](https://colosseum.com/projects/explore/maindocs): `/api/survival/evidence?checkpoint=7d` exposes the exact observations, thresholds, counts, and a SHA-256 digest. The Action can stamp a reading on Solana, but this endpoint truthfully reports `onchainAnchor: null` until a signature is stored and verified.

### Defer or reject

- Do not build a custom Kafka, ClickHouse, or WebSocket indexing layer. Ionic’s architecture is relevant evidence for a data platform, but it would dilute this submission and duplicate CoinGecko’s role.
- Do not add arbitrary AI explanations or causal market commentary. A winner’s polished report is useful only when the underlying methodology is reproducible; our advantage is that unsupported claims remain visibly unsupported.
- Do not add referrals, commissions, or transaction monetization from Wink. The share mechanic is useful; the business model is outside this track’s core proof.

### Evidence-backed positioning

The strongest gap is not another token dashboard. It is a dated, inspectable answer to: “Did this pool merely retain a balance, or did people keep trading it?” The product should make that answer easy to verify, compare, and share.

## Current blockers

This workspace has no configured Git remote or verified live deployment. The field note is implemented locally; it is not yet a public demo. A first-place claim would require judging and cannot be promised.

## Latest local verification

On 14 December, the refreshed seven-day cohort contained 180 valid observations: 80 pools had at least $1,000 in reserves (44.4%), and none had $100 in trailing 24-hour volume (0.0%). The production field note and `/api/survival/evidence?checkpoint=7d` returned matching figures and 180 underlying rows. Typecheck, 115 tests, and the production build passed. The next submission work is screenshots, a short demo, public deployment, and a final public-link check.
