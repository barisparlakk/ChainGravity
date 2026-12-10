# Day-1 probe (10 Dec 2026)

Feasibility check run before building: does Coingecko have enough cross-chain data (pools, holder history, daily candles) on Solana and at least one other chain for the largest multi-chain tokens? Output of `npm run probe`.

## Correction to `summary.md`

`summary.md` scores each chain by its **top pool's `reserve_in_usd`**. That field counts both sides of a pair, and spam pairs with mispriced tokens inflate it. Example: on Solana the `#BTB / SUSHI` pool shows $1.68M, while SUSHI's own Solana liquidity (`total_reserve_in_usd` on the token endpoint, "the total reserve of the requested token only across all its pools") is $2,184.

Re-scored with the token-level `total_reserve_in_usd` (other criteria unchanged: ≥ 14 holder-chart points, ≥ 30 daily candles):

| Min token liquidity per chain | Tokens qualifying (Solana + ≥ 1 other chain) |
|---|---:|
| $10k | 59 |
| $50k | 46 |
| $100k | 36 |

The `altSolanaMint` column in `summary.md` (symbol search for other Solana mints) is not reliable: symbol search returns spam pools with fake reserves. ChainGravity uses Coingecko's `detail_platforms` mint and verifies it onchain instead.
