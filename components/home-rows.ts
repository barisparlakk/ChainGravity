import type { BridgeCheck, Group, Regime, TokenSummary } from "@/lib/types";
import {
  formatBridgeShort,
  formatOriginEvidence,
  formatPlatform,
} from "@/lib/format";

/**
 * Compact fields the client-side analytics charts and screener table need.
 * Mapped on the server so the prerendered home payload stays fast and lean.
 */
export interface HomeRow {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  marketCapUsd: number | null;
  marketCapRank: number | null;
  priceUsd: number | null;
  group: Group;
  regime: Regime;
  /** Display name of the chain the token started on. */
  origin: string;
  /** Plain-words origin evidence. */
  evidence: string;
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
  /** Plain-words bridge check. */
  bridge: string;
  bridgeKind: BridgeCheck["kind"] | null;
  /** Non-null only for Wormhole Portal wraps. False flags a contract mismatch. */
  wormholeMatchesCoingecko: boolean | null;
  flags: string[];
}

const IMAGE_PREFIX = "https://coin-images.coingecko.com/coins/images/";

/** Logo URLs share a long prefix; send only the tail to keep the page small. */
function shortenImage(url: string | null): string | null {
  return url && url.startsWith(IMAGE_PREFIX) ? url.slice(IMAGE_PREFIX.length) : url;
}

export function restoreImage(image: string | null): string | null {
  if (!image) return null;
  return image.startsWith("http") ? image : IMAGE_PREFIX + image;
}

export function toHomeRow(token: TokenSummary): HomeRow {
  const bridge = token.mint && !token.mint.error ? token.mint.bridge : null;
  return {
    id: token.id,
    symbol: token.symbol,
    name: token.name,
    image: shortenImage(token.image),
    marketCapUsd: token.marketCapUsd,
    marketCapRank: token.marketCapRank,
    priceUsd: token.priceUsd,
    group: token.group,
    regime: token.regime,
    origin: formatPlatform(token.origin.platform),
    evidence: formatOriginEvidence(token.origin.evidence),
    otherChainCount: token.otherChainCount,
    solLiquidityUsd: token.solana.liquidityUsd,
    solVolume24hUsd: token.solana.volume24hUsd,
    solHolders: token.solana.holders?.latest ?? null,
    liquidityShare: token.metrics.solLiquidityShare,
    volumeShare: token.metrics.solVolumeShare24h,
    holderShare: token.metrics.solHolderShare,
    holderGrowth90d: token.metrics.solHolderGrowth90d,
    bridge: formatBridgeShort(token.mint),
    bridgeKind: bridge?.kind ?? null,
    wormholeMatchesCoingecko:
      bridge?.kind === "wormhole-portal" ? bridge.matchesCoingecko : null,
    flags: token.flags,
  };
}
