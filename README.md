# ChainGravity

**Live:** https://chaingravity.vercel.app

When a token expands to Solana from another chain, does anything actually move over: the liquidity, the trading, the holders? Or is the Solana mint a **ghost bridge**, a token that exists on Solana but barely lives there?

ChainGravity measures that for 146 multi-chain tokens. It sets each token's Solana side against every other chain it trades on, checks the Solana mint on chain, and publishes one report per token with its sources, timestamps and a fingerprint recorded on Solana devnet.

**Current snapshot (10 Dec 2026, 08:37 UTC).** Of 60 crypto tokens that expanded to Solana from another chain, 17 are ghost bridges: Solana holds under 2% of their DEX liquidity and of their trading. The median token keeps 11.6% of its liquidity on Solana. The cut-off matters, so the site gives the count at three of them: 11 at 1%, 17 at 2%, 22 at 5%.

![Overview: every token's logo placed by how much of it is on Solana, from ghost bridges on the left to tokens that moved in on the right](docs/screenshots/overview.png)

## What's in the app

- **Tokens** (`/`). Every token's logo on one axis, placed by Solana's share of its DEX liquidity or 24h volume, whichever is higher. The verdicts use the same cutoffs on the same two shares. Switch between crypto, stablecoins, tokenized assets, wrapped coins and liquid staking. Below it is a sortable table with filters and CSV export. Press `/` on any page to find a token.
- **Token reports** (`/token/[id]`). Each page answers "Did this token move to Solana?", then shows its liquidity, volume and holders chain by chain, Solana's holder history next to up to three other chains, and Solana's daily share of trading. Each report also covers origin evidence, Wormhole verification, the list of upstream requests behind it, and a "Verify on devnet" button for the devnet fingerprint. Every report also has a share card (Open Graph image).
- **Check a wallet** (`/holdings`). Paste a Solana address, or connect a wallet (read only, nothing is signed). It shows which of its SPL tokens are ghost bridges and what they are worth.
- **How it works** (`/methods`). Which tokens are in the study, every cutoff, what each number means, what was left out and why, and the known limits.

| Token report | Check a wallet | 375px |
| --- | --- | --- |
| ![LINK report: the verdict, its place on the axis and its liquidity chain by chain](docs/screenshots/token-link.png) | ![Wallet check for a wallet holding LINK and USDC](docs/screenshots/your-wallet.png) | ![Overview on a phone](docs/screenshots/mobile.png) |

## How regimes are assigned

All figures come from DEX pools. Centralized exchanges are not counted.

| Regime | Rule |
| --- | --- |
| Ghost bridge | Solana's share of DEX liquidity **and** of 24h DEX volume are both under 2% |
| Moved in | Either share is 25% or more, and Solana holders have not fallen more than 10% in 90 days |
| Outpost | Everything in between |
| Solana native | The token originated on Solana (shown, but kept out of the headline) |

Origin is decided by the strongest evidence available. Wormhole wrapped-asset metadata comes first, then CoinGecko's primary platform, then the chain with the earliest pool. When those sources disagree, the report says so instead of picking one quietly.

Liquidity uses the token's own reserve in each pool (`total_reserve_in_usd`), not the pool's two-sided reserve. Spam pairs inflate the two-sided number.

## How the CoinGecko API is used

All market data comes from the CoinGecko Pro API, including its on-chain (GeckoTerminal) endpoints. A snapshot is a batch run (`npm run pipeline`), and the website serves the saved result. **The API key is used only by the pipeline on the build machine. It is never sent to the browser and is not needed by the deployed site.**

| Endpoint | What it's for |
| --- | --- |
| `/coins/markets` | Rank candidates by market cap (top 250) |
| `/coins/list?include_platform=true` | Find coins with a Solana address plus at least one other chain |
| `/coins/{id}` | Platform addresses, categories (for grouping), primary platform (origin evidence) |
| `/onchain/networks` | Map CoinGecko platforms to on-chain networks |
| `/onchain/networks/{net}/tokens/{addr}?include=top_pools` | Per-chain DEX liquidity, 24h volume, holder count, pool creation dates |
| `/onchain/networks/{net}/tokens/{addr}/holders_chart?days=max` | Holder history for the 90-day Solana vs. other-chain comparison |
| `/onchain/networks/{net}/tokens/{addr}/ohlcv/day` | Daily volume for the 30-day share and the previous 30 days |

The current snapshot made 2,710 CoinGecko requests with 0 failures. Every request is logged with its timestamp, path and status in [`data/snapshot/requests.jsonl`](data/snapshot/requests.jsonl), and each token page lists the requests behind its numbers. CoinGecko and GeckoTerminal are credited, with links, wherever their data appears.

## How Solana is used

1. **Mint verification on mainnet (read only).** For every token, the pipeline reads the Solana mint account over RPC and confirms it is a real SPL Token or Token-2022 mint before the token enters the study. It records the decimals, the supply and the mint authority. That supply feeds the "value sitting on Solana" figure.
2. **Wormhole verification.** When the mint authority is the Wormhole Token Bridge signer, the pipeline derives the bridge's wrapped-asset metadata account (`["meta", mint]` under `wormDTUJ6AWPNvk59vGQbDvGJmqbDTdgWgAqcLBCgUb`). It decodes the source chain and source token address, then checks them against CoinGecko's address for that chain. 15 tokens are Wormhole wraps; 14 match. For ELON, Wormhole points to a different Ethereum contract than CoinGecko does, and the report shows that disagreement.
3. **Wallet holdings (read only).** `/api/holdings/[address]` calls `getTokenAccountsByOwner` for both token programs on mainnet and matches the mints against the study. No signing, no transactions, no funded wallet.
4. **Report fingerprints on devnet.** Each report is hashed (sha256 of its canonical JSON). The hashes are written to Solana devnet as SPL Memo transactions, signed by `9m3tau575WMNerJZ4nvcr6oEhdmEBPJ9evAnc2aEXKsm`, in 38 transactions covering all 146 reports. Records are in [`data/anchors.json`](data/anchors.json). On any token page, "Verify on devnet" fetches the transaction from devnet in your browser and recomputes the hash from the report on the page. This shows the report has not been edited since the snapshot. It does not show the data is right.

Nothing in ChainGravity spends real funds or needs a funded wallet from a visitor.

## Running it

Requires Node 22 or newer.

```bash
npm install
cp .env.example .env    # fill in COINGECKO_API_KEY only if you will run the pipeline
npm run build && npm start
```

The repo ships with a complete snapshot in `data/snapshot/`, so the site runs without any keys.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run pipeline` | Take a new snapshot (needs `COINGECKO_API_KEY`; takes a few minutes) |
| `npm run logos` | Save logos for any new tokens to `public/logos`, so the site never loads images from another host |
| `npx tsx --env-file=.env scripts/anchor/run.ts` | Write fingerprints for new reports to devnet. On first run it creates a devnet keypair in `.env` and prints the address to fund at [faucet.solana.com](https://faucet.solana.com). Reports already anchored are skipped. |
| `npm test` | Unit tests for metrics, regimes, origin, holders, hashing, memo packing |
| `npm run typecheck` / `npm run lint` | Static checks |

### Environment

| Variable | Needed by | Default |
| --- | --- | --- |
| `COINGECKO_API_KEY` | pipeline | none |
| `SOLANA_RPC_URL` | pipeline, holdings API | `https://api.mainnet-beta.solana.com` |
| `DEVNET_ANCHOR_SECRET_KEY` | anchor script | created on first run |
| `SOLANA_DEVNET_RPC_URL` | anchor script | `https://api.devnet.solana.com` |
| `NEXT_PUBLIC_SITE_URL` | share links and cards | `http://localhost:3000` |

If your network blocks CoinGecko or Solana RPC, Node 24 can route through an HTTP proxy with `HTTPS_PROXY=http://host:port NODE_USE_ENV_PROXY=1`. Keep proxy settings in your environment, not in code.

## Layout

```
app/                 Next.js App Router pages, OG images, holdings API route
components/          UI (presence axis, token table, charts, search, anchor check, wallet check)
lib/presence.ts      The presence axis: its scale, and how logos stack on it
lib/pipeline/        Snapshot pipeline: CoinGecko client, metrics, regimes, origin, grouping, hashing
lib/solana/          Mainnet RPC client, Wormhole metadata decoding
lib/anchor/          Canonical JSON, memo format, in-browser verification
scripts/             Pipeline and anchor entry points (plus the original feasibility probe)
data/snapshot/       index.json, one report per token, request log
data/anchors.json    Devnet transaction for each report fingerprint
```

## Limits

- DEX liquidity and volume only. Centralized exchange order books are not counted, so a token that trades mostly on centralized exchanges can look thinner than it is everywhere.
- Holder counts come from CoinGecko on-chain data, counted per chain. One wallet holding on two chains counts once on each.
- Supply on Solana is read from the mint. For bridge designs that lock rather than mint, "bridged value" is only reported for Wormhole wraps, where the bridge can be checked on chain.
- A snapshot is a point in time. Each page shows when its numbers were taken.

---

Data powered by [CoinGecko](https://www.coingecko.com/en/api?utm_source=chaingravity&utm_medium=referral). On-chain data powered by [GeckoTerminal](https://www.geckoterminal.com/?utm_source=chaingravity&utm_medium=referral). Token logos belong to their projects. The interface is set in [Archivo](https://github.com/Omnibus-Type/Archivo) (SIL Open Font License). ChainGravity is an independent project and is not affiliated with CoinGecko, Wormhole or the Solana Foundation.
