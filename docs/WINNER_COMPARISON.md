# Product comparison — 14 December 2026

The comparisons below concern demonstrated historical product workflows in Colosseum's evidence, not current commercial adoption or an exhaustive competitor survey.

| Winner | Recorded implementation | 1Board before this change | Product lesson applied |
|---|---|---|---|
| [YieldCompass](https://colosseum.com/projects/explore/yieldcompass) — published Winner | Realized yield versus risk map, side-by-side strategies, detailed methodology and reports. Demo evidence retrieved earlier in this session; source capture date was unavailable. | Position-size screen and venue breakdown at a single captured moment. | Let users compare the same position under explicit alternative conditions and inspect why its result changes. |
| [CONYR](https://colosseum.com/projects/explore/conyr) — 5th Place Infrastructure | Solana transaction ingestion, token validation, FIFO positions, and a live PnL event feed. Refreshed Copilot demo evidence on 14 December. ML components were described but not demonstrated. | Dated CoinGecko observations, rather than a transaction event engine. | Keep the inputs, coverage, and derived output inspectable. Export the complete scenario evidence, with missing observations counted. |

## Implemented: Liquidity Stress Lab

Inside a token's Exit Lab, use the existing position size to test reserve withdrawals, turnover declines, and loss of one DEX. The simulator reranks the observed pools after each shock, reports how many individual pools still meet the screen, and displays a clickable 25-scenario resilience map. Independent reserve and turnover breakpoints show how far the baseline venue can deteriorate before the position reaches a threshold.

The JSON export contains the captured pool inputs, source timestamp, scenario parameters, assumptions, coverage label, and computed result. Older saved examples clearly disclose their partial pool coverage. New token refreshes retain the full returned sample of up to 200 pools.

This is a scenario analysis feature. Thresholds remain assumptions; results do not predict slippage, future activity, or execution. The feature extends a useful winner pattern, but no evidence establishes that competitors lack it or that it will win a prize.
