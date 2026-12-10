// Shared data contract between the snapshot pipeline (scripts/pipeline, lib/pipeline)
// and the web app (app/, components/). Change only with the orchestrator's sign-off.

export type Iso = string;

/** One upstream request behind a number. `path` never contains the API key. */
export interface SourceRef {
  provider: "coingecko" | "geckoterminal" | "solana-rpc";
  /** e.g. "GET /onchain/networks/solana/tokens/<addr>?include=top_pools" or "getAccountInfo <mint>" */
  path: string;
  fetchedAt: Iso;
}

/** [timestamp, value] */
export type Point = [Iso, number];

export interface HolderStats {
  latest: number | null;
  latestAt: Iso | null;
  /** value of the last point at or before latestAt - 30d / - 90d; null if the chart doesn't reach back that far */
  d30: number | null;
  d90: number | null;
  /** first point of the chart (how far back Coingecko's data goes) */
  firstAt: Iso | null;
  /** downsampled to at most one point per 7 days, oldest first */
  series: Point[];
}

export interface ChainSide {
  /** onchain network id, e.g. "eth", "solana", "bsc" */
  network: string;
  networkName: string;
  /** Coingecko asset platform id, e.g. "ethereum" */
  assetPlatform: string;
  address: string;
  isSolana: boolean;
  /** token-level `total_reserve_in_usd` (the token's own liquidity across its pools) */
  liquidityUsd: number | null;
  /** token-level `volume_usd.h24` */
  volume24hUsd: number | null;
  topPool: { address: string; name: string; dexId: string | null } | null;
  /** fetched for Solana and for every other side with liquidityUsd >= Thresholds.minSideLiquidityUsd (max 8 sides); null when not fetched or unavailable */
  holders: HolderStats | null;
  /** daily USD volume from token-level OHLCV (Coingecko builds it from the token's top pool), oldest first, ≤ 90 points */
  dailyVolume: Point[] | null;
  geckoterminalUrl: string;
  /** human-readable reasons for every null above, e.g. "holders_chart returned no points" */
  gaps: string[];
  sources: SourceRef[];
}

export type BridgeCheck =
  | {
      kind: "wormhole-portal";
      /** Wormhole chain id read from the token bridge WrappedMeta account */
      originChainId: number;
      originChainName: string | null;
      /** original token address (hex, 0x-prefixed, 20 bytes for EVM chains) */
      originAddress: string;
      /** does originAddress equal Coingecko's contract address on that chain? null if Coingecko has no address there */
      matchesCoingecko: boolean | null;
    }
  | { kind: "fixed-supply" } // mint authority revoked
  | {
      kind: "authority";
      authority: string;
      /** owner program of the authority account, null if the account doesn't exist (e.g. an unfunded PDA or plain key) */
      authorityOwnerProgram: string | null;
      /** label only when the owner program is in lib/solana/known-programs.ts */
      authorityOwnerLabel: string | null;
    };

export interface SolanaMintCheck {
  mint: string;
  program: "spl-token" | "token-2022" | "other";
  supplyRaw: string;
  decimals: number;
  /** supplyRaw / 10^decimals */
  supply: number;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  bridge: BridgeCheck;
  /** supply on Solana × Coingecko USD price; null if price unknown. Only "bridged" value when bridge.kind === "wormhole-portal". */
  supplyValueUsd: number | null;
  slot: number;
  checkedAt: Iso;
  error: string | null;
}

export type Regime =
  | "moved-in" // migration worked
  | "outpost"
  | "ghost-bridge"
  | "solana-native" // origin.platform === "solana" (control group: did it spread OUT of Solana?)
  | "insufficient-data";

export type Group = "crypto" | "stablecoin" | "tokenized-asset" | "liquid-staking" | "wrapped";

export interface TokenMetrics {
  /** Solana liquidity / sum of liquidity over all chains with liquidity data (0..1) */
  solLiquidityShare: number | null;
  /** Solana 24h volume / sum over all chains with volume data (0..1) */
  solVolumeShare24h: number | null;
  /** Solana holders / sum of holders over holderShareChains (0..1). Same owner on 2 chains counts twice. */
  solHolderShare: number | null;
  solHolderShare90dAgo: number | null;
  /** latest / d90 - 1 */
  solHolderGrowth90d: number | null;
  /** best (highest liquidity) non-Solana chain's holder growth, same definition */
  topOtherHolderGrowth90d: number | null;
  /** Solana share of summed dailyVolume over the last 30 days vs the 30 days before (chains with dailyVolume only) */
  solVolumeShare30d: number | null;
  solVolumeSharePrev30d: number | null;
  /** SolanaMintCheck.supplyValueUsd (value of the supply that exists on Solana) */
  solSupplyValueUsd: number | null;
  /** same as solSupplyValueUsd, but ONLY when the mint is a verified Wormhole Portal wrap; else null */
  bridgedValueUsd: number | null;
  /** solSupplyValueUsd / Solana liquidityUsd ("dollars on Solana per dollar in Solana pools"); null if liquidity is 0 */
  idleMultiple: number | null;
  /** number of chains with liquidity data in the liquidity/volume denominators */
  chainsCompared: number;
  /** networks used for solHolderShare and solHolderShare90dAgo (identical set: chains with both a latest and a d90 point) */
  holderShareChains: string[];
}

export interface Origin {
  /** asset platform id of the chain the token most likely started on; null if unknown */
  platform: string | null;
  evidence: "wormhole-meta" | "coingecko-primary-platform" | "earliest-pool" | "unknown";
  /** human-readable, e.g. "Wormhole WrappedMeta: chain 2 (Ethereum), 0x6b35…" or "Earliest top pool: eth, 2020-09-01" */
  detail: string;
  /** earliest `pool_created_at` among each chain's top pools, per network (supporting evidence) */
  earliestPoolByNetwork: Record<string, Iso | null>;
  /** true when the evidence sources disagree on whether the token started on Solana */
  disputed: boolean;
}

export interface TokenReport {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  marketCapUsd: number | null;
  marketCapRank: number | null;
  priceUsd: number | null;
  categories: string[];
  group: Group;
  /** Coingecko `asset_platform_id` (its primary platform); not proof of origin */
  primaryPlatform: string | null;
  origin: Origin;
  solana: ChainSide;
  /** every other chain with a mapped address, sorted by liquidityUsd desc (nulls last) */
  others: ChainSide[];
  mint: SolanaMintCheck | null;
  metrics: TokenMetrics;
  regime: Regime;
  /** e.g. ["Solana holds 0.4% of liquidity (< 2%)", "Solana holds 0.8% of 24h volume (< 2%)"] */
  regimeReasons: string[];
  /** "fading": Solana holders fell > 10% over 90 days; "origin-disputed"; "no-solana-pools" */
  flags: string[];
  generatedAt: Iso;
  /** sha256 hex of the canonical JSON of this report with reportHash set to "" */
  reportHash: string;
}

/** TokenReport without the heavy series, for the leaderboard index */
export type TokenSummary = Omit<TokenReport, "solana" | "others"> & {
  solana: Omit<ChainSide, "holders" | "dailyVolume"> & { holders: Omit<HolderStats, "series"> | null };
  topOther: (Omit<ChainSide, "holders" | "dailyVolume"> & { holders: Omit<HolderStats, "series"> | null }) | null;
  otherChainCount: number;
};

export interface Thresholds {
  ghostMaxShare: number; // 0.02
  movedInMinShare: number; // 0.25
  fadingHolderDrop: number; // -0.10
  minHomeLiquidityUsd: number; // 50_000: a token enters the study if some non-Solana side has at least this liquidity
  minSideLiquidityUsd: number; // 10_000: holders + daily volume are fetched for sides above this
  universeTopN: number; // 250
}

export interface Headline {
  /** one sentence, every number in it also in `numbers`. numbers must include ghost counts at 1%, 2% and 5% cut-offs (ghostAt1pct, ghostAt2pct, ghostAt5pct) */
  text: string;
  numbers: Record<string, number>;
  /** which tokens it covers, e.g. "group=crypto, primaryPlatform≠solana" */
  scope: string;
}

export interface SnapshotIndex {
  schemaVersion: 1;
  generatedAt: Iso;
  thresholds: Thresholds;
  universe: {
    rule: string;
    candidates: number;
    included: number;
    excluded: { id: string; symbol: string; reason: string }[];
  };
  headline: Headline;
  counts: Record<Regime, number>;
  calls: { coingecko: number; rpc: number; failed: number };
  tokens: TokenSummary[];
}
