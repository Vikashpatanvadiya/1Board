# Review remediation checklist

- [x] 1. Unresolved pools record missing checks; ambiguous legacy zero rows are excluded. Radar and survival feed prices remain null when unknown.
- [x] 2. Request-local source provenance preserves actual fetch times, cached/stale state, snapshot metadata, and conservative watchlist baseline rejection. Delayed API checks surface a dashboard warning.
- [x] 3. Pagination distinguishes completion, page cap, partial upstream failure, and first-page failure. Exit and Stress Labs disclose incomplete coverage.
- [x] 4. Mint comparisons preserve case; decoded public keys and chart inputs are validated. Independent RPC mint ownership verification remains explicitly outside the CoinGecko-only analytics path.
- [x] 5. Missing inputs receive no synthetic values; observed weights and coverage are disclosed. Positive retention screening is reachable without unavailable deployer trust; empty evidence yields a null rank.
- [x] 6. Automatic transaction submission was removed. Memo verification checks confirmed transaction success, program identity, exact week, and expected hash; legacy proofs without a preimage are explicitly unverified.
- [x] 7. Reviewed local product changes are included in this remediation commit for GitHub main.
- [x] 8. Critical financial payloads (markets, pools, OHLC, market history, trades and holders) receive runtime validation; holder failure and invalid-mint/chart states are explicit. Snapshot writes use atomic replacement locally and check KV write status.
- [x] 9. Analytical universes and screening assumptions are documented in ANALYTICAL_SCOPE.md.
- [x] 10. Removed the no-op insight control, obsolete authority enrichment and automatic signer; replaced unsupported safety/proof claims with narrower observed-data labels.

Each item is marked complete only after implementation and verification. Winning is a competitive objective, not a promised result.

Verification: typecheck and production build passed; 138 tests passed, including regression tests for pagination completeness, malformed upstream values, missing scoring inputs, case-preserving public-key validation, request provenance isolation, and Memo content mismatches. A live Jupiter request disclosed page-limit truncation after ten pages and returned source provenance; an invalid chart target returned 400 before upstream access. Browser automation was unavailable for the final visual check, so no new visual walkthrough is claimed.

Limits retained deliberately: capacity remains a documented heuristic, not executable CLMM depth; legacy zero observations cannot be retrospectively reconstructed; process-local throttling is not a distributed quota service; the proof verifier is implemented but no fee-paying transaction was sent to test it. Unrelated captured snapshot changes already in the workspace are left outside the code remediation commit.
