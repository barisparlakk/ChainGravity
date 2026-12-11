import type { BridgeCheck, Group, Regime, TokenSummary } from "@/lib/types";
import { formatPlatform } from "@/lib/format";

/**
 * Compact fields the client-side presence field and token table need.
 * Mapped on the server so the prerendered home payload stays fast and lean.
 */
export interface HomeRow {
  id: string;
  symbol: string;
  name: string;
  marketCapUsd: number | null;
  group: Group;
  regime: Regime;
  /** Display name of the chain the token started on. */
  origin: string;
  /** Number of non-Solana chains tracked for this token. */
  otherChainCount: number;
  /** Solana DEX liquidity in USD. */
  solLiquidityUsd: number | null;
  /** Solana 24h DEX volume in USD. */
  solVolume24hUsd: number | null;
  /** Latest Solana holder count. */
  solHolders: number | null;
  liquidityShare: number | null;
  volumeShare: number | null;
  holderShare: number | null;
  holderGrowth90d: number | null;
  bridgeKind: BridgeCheck["kind"] | null;
  /** Non-null only for Wormhole Portal wraps. False flags a contract mismatch. */
  wormholeMatchesCoingecko: boolean | null;
  flags: string[];
}

export function toHomeRow(token: TokenSummary): HomeRow {
  const bridge = token.mint && !token.mint.error ? token.mint.bridge : null;
  return {
    id: token.id,
    symbol: token.symbol,
    name: token.name,
    marketCapUsd: token.marketCapUsd,
    group: token.group,
    regime: token.regime,
    origin: formatPlatform(token.origin.platform),
    otherChainCount: token.otherChainCount,
    solLiquidityUsd: token.solana.liquidityUsd,
    solVolume24hUsd: token.solana.volume24hUsd,
    solHolders: token.solana.holders?.latest ?? null,
    liquidityShare: token.metrics.solLiquidityShare,
    volumeShare: token.metrics.solVolumeShare24h,
    holderShare: token.metrics.solHolderShare,
    holderGrowth90d: token.metrics.solHolderGrowth90d,
    bridgeKind: bridge?.kind ?? null,
    wormholeMatchesCoingecko:
      bridge?.kind === "wormhole-portal" ? bridge.matchesCoingecko : null,
    flags: token.flags,
  };
}
