# Recap media and Crypto News

## Local recap exports

Open a stored daily recap under `/recap/YYYY-MM-DD`. The recap studio builds a storyboard from that edition's captured facts, including date, SOL price and market cap, and available tracked gainers/decliners. No missing mover is fabricated.

- Video: 15, 30, or 60 seconds; landscape or portrait. Canvas + MediaRecorder produces a silent WebM (or MP4 when that is the browser's supported recorder format). Export takes real time and requires a visible tab. Unsupported browsers get an explicit error and can still export PNG/captions.
- Image: PNG for the selected scene, with date, attribution, and research disclaimer.
- Captions: SRT aligned to the selected video length. The embedded scene text and SRT are not an audio narration.
- X: editable drafts, copy individually or together, and open X's composer for review. No posting API or automatic publishing exists. Plain character counts do not implement all of X's weighted-text rules.

## OpenHiggsfield integration

Protocol reference: https://github.com/wide-trace/open-higgsfield, inspected `src/generation/platform.ts`, `to-platform.ts`, and catalog defaults. This is an independently implemented adapter, not a copied or bundled Next.js 16 application. The studio's free source code does not provide free inference credits.

Set server-only `HF_API_BASE_URL` (HTTPS provider origin) and `OPEN_HIGGSFIELD_API_KEY`. Keep both in the environment. No key is entered in the client, stored in localStorage, or returned by the configuration endpoint.

The optional panel submits only after a user confirms provider usage and clicks a generation action. Models are restricted to the verified catalog mappings: `z-image/turbo` (image, 1k) and `wan/v2.6/text-to-video` (5s, 720p), both 16:9. Generated output is illustrative background art, not a replacement for the verified data video. Artwork can be opened/downloaded separately; it is not automatically composited into the recap.

`POST /api/media` accepts a stored recap date and media kind. It submits once with `Authorization: Key …`, does not retry a paid POST, and deduplicates the same date/kind for one minute within the process. Jobs return signed status tokens valid for ten minutes. `GET /api/media?job=…` checks the provider's `/requests/{id}/status`; it never follows client-supplied status URLs. The client polls every four seconds with a deadline and stops on errors. Results must be HTTPS URLs. The adapter does not host provider media or guarantee its retention.

The connector is designed for a local/single-owner instance. A public multi-user deployment needs authentication, per-user budgets, persistent job ownership, and distributed idempotency before exposing an account's generation credits. This task does not deploy the app or incur provider charges. Live inference requires real credentials and has not been claimed as verified by mocked protocol tests.

## Crypto News

`/news` is an editorial digital newspaper, an intentional serif/paper exception to the dashboard theme. News rows open `/news?story=…` within Control. The selected story is resolved only against the CoinGecko feed; arbitrary URLs are never fetched by the server.

CoinGecko supplies headline, author, source, publication time, image, and URL. This endpoint does not provide publisher article bodies. The in-app briefing displays available metadata and labels Control's general research context. It does not invent or scrape a full article. An optional credited link opens the original publisher. Headlines can rotate out of the live feed; that case shows a return-to-edition state.

## Evidence and chart states

Radar prioritizes mature tracked pools before recent launches, instead of filling every row with unrated newborn pools. Historical scores still require their actual age and baseline observations; no history is invented. “Not yet rated” remains neutral. Frozen report cards are unchanged.

Movers and pool details use Radix/shadcn portal dialogs for viewport bounds, scroll locking, Escape, and focus management. Tiny chart prices use compact scientific notation. Extreme positive candle ranges use a clearly labeled logarithmic scale. A one-candle pool displays that observation with a warning that it cannot establish a trend. A single sector capture displays current allocation bars; multiple captures show the historical stacked area.
