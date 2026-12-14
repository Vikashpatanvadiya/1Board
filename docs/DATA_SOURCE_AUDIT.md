# CoinGecko data source audit

User requirement: analytical data should come from CoinGecko. Market modules, pool discovery, exit capacity, stress scenarios, watchlist readings, narratives and treasuries already use CoinGecko.

Changes made:
- Holder concentration now uses CoinGecko top holders and holder history only; the Helius fallback is removed.
- Deployer history now reports unavailable. The CoinGecko endpoints used here do not establish a token's deployer or its prior launches. No inferred replacement is fabricated.
- Token authority RPC calls are removed. Authority fields remain unknown.
- Legacy token and holder caches sourced from external analytics are excluded from the active routes.
- Solana Discovery calls `/coins/megafilter`, filters by Solana platform, market cap ceiling and volume floor, then resolves the mint through CoinGecko for Exit Lab.

SDK limitation: the current npm release, 9.1.1, has no named Coins Megafilter method. The integration uses its generic request support, shared client and retries. Response typing uses the SDK's market response shape. The official Megafilter documentation and full SDK method list were checked. The endpoint requires Analyst access or above and returns up to 20 listed coins per page. Its market figures include all venues; they are not Solana DEX capacity.

Wallet balance reads, Action blockhash retrieval, and memo verification still require Solana RPC for blockchain operations. These are separate from analytical market data. The unused legacy `lib/solana/helius.ts` remains in source, but token analytics no longer import it.

Additional Pro features worth building next: pool megafilter for unlisted token discovery, holder-history changes for watchlist context, and Coin Insights with explicit source and time. These are opportunities, not claims of implemented functionality.

References: https://docs.coingecko.com/reference/coins-megafilter and https://docs.coingecko.com/docs/sdk-typescript-methods
