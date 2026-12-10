import type { Group, Regime, TokenSummary } from "@/lib/types";
import {
  formatBridgeShort,
  formatOriginEvidence,
  formatPlatform,
} from "@/lib/format";

/**
 * The only fields the client-side leaderboard and strip need. The home page maps the
 * full index to this shape on the server so the prerendered page stays small.
 */
export interface HomeRow {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  marketCapUsd: number | null;
  group: Group;
  regime: Regime;
  /** Display name of the chain the token started on. */
  origin: string;
  /** Plain-words origin evidence. */
  evidence: string;
  liquidityShare: number | null;
  volumeShare: number | null;
  holderShare: number | null;
  holderGrowth90d: number | null;
  /** Plain-words bridge check. */
  bridge: string;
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
  return {
    id: token.id,
    symbol: token.symbol,
    name: token.name,
    image: shortenImage(token.image),
    marketCapUsd: token.marketCapUsd,
    group: token.group,
    regime: token.regime,
    origin: formatPlatform(token.origin.platform),
    evidence: formatOriginEvidence(token.origin.evidence),
    liquidityShare: token.metrics.solLiquidityShare,
    volumeShare: token.metrics.solVolumeShare24h,
    holderShare: token.metrics.solHolderShare,
    holderGrowth90d: token.metrics.solHolderGrowth90d,
    bridge: formatBridgeShort(token.mint),
  };
}
