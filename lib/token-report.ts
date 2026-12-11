import { formatAddress, formatUsd, plain } from "./format";
import type { ChainSide, SolanaMintCheck, SourceRef } from "./types";

export function collectSources(solana: ChainSide, others: ChainSide[]): SourceRef[] {
  const seen = new Set<string>();
  const list: SourceRef[] = [];
  for (const chain of [solana, ...others]) {
    for (const ref of chain.sources) {
      const key = `${ref.provider}|${ref.path}|${ref.fetchedAt}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(ref);
      }
    }
  }
  return list;
}

export function chainHolderGrowth90d(chain: ChainSide): number | null {
  if (
    !chain.holders ||
    chain.holders.latest === null ||
    chain.holders.d90 === null ||
    chain.holders.d90 <= 0
  ) {
    return null;
  }
  return chain.holders.latest / chain.holders.d90 - 1;
}

export function isValidPoolDate(iso: string | null): iso is string {
  if (!iso) return false;
  const ts = new Date(iso).getTime();
  return Number.isFinite(ts) && ts !== 0;
}

export function formatThresholdUsd(usd: number): string {
  if (usd >= 1_000 && usd < 1_000_000 && usd % 1_000 === 0) {
    return `$${usd / 1_000}K`;
  }
  return formatUsd(usd);
}

export function getChainRawGaps(chain: ChainSide): string[] {
  if (chain.gaps.length > 0) {
    return chain.gaps.map(plain);
  }
  const growth = chainHolderGrowth90d(chain);
  const hasAnyNull =
    chain.liquidityUsd === null ||
    chain.volume24hUsd === null ||
    chain.holders === null ||
    chain.holders.latest === null ||
    growth === null;
  return hasAnyNull ? ["History under 90d or not reported in snapshot"] : [];
}

const OUTSIDE_TOP_SIDES_RE =
  /^Holders and daily volume not fetched \(outside the \d+ chains with the most liquidity\)$/;
const BELOW_LIQ_FLOOR_RE =
  /^Holders and daily volume not fetched \(liquidity below /;
const NO_LIQ_MSG = "GeckoTerminal reports no liquidity figure for this token";
const NO_VOL_MSG = "GeckoTerminal reports no 24h volume for this token";
const NO_HOLDERS_MSG = "No holder history available";
const SHORT_HISTORY_MSG = "History under 90d or not reported in snapshot";

export function buildTableGapSummary(
  chains: ChainSide[],
  minSideLiquidityUsd: number
): {
  footnotes: string[];
  isHoisted: (reason: string) => boolean;
} {
  const counts = new Map<string, number>();
  let outsideTopCount = 0;
  let belowFloorCount = 0;

  for (const chain of chains) {
    for (const reason of getChainRawGaps(chain)) {
      counts.set(reason, (counts.get(reason) ?? 0) + 1);
      if (OUTSIDE_TOP_SIDES_RE.test(reason)) outsideTopCount++;
      if (BELOW_LIQ_FLOOR_RE.test(reason)) belowFloorCount++;
    }
  }

  const hoistedExact = new Set<string>();
  const footnotes: string[] = [];
  let hoistFetchPolicy = false;

  if (outsideTopCount + belowFloorCount >= 2) {
    hoistFetchPolicy = true;
    const minLiqLabel = formatThresholdUsd(minSideLiquidityUsd);
    if (outsideTopCount > 0 && belowFloorCount > 0) {
      footnotes.push(
        `Holder and daily volume history is fetched only for the 8 chains with the most liquidity and at least ${minLiqLabel}.`
      );
    } else if (outsideTopCount > 0) {
      footnotes.push(
        "Holder and daily volume history is fetched only for the 8 chains with the most liquidity."
      );
    } else {
      footnotes.push(
        `Holder and daily volume history is fetched only for chains with at least ${minLiqLabel} in liquidity.`
      );
    }
  }

  const noLiqCount = counts.get(NO_LIQ_MSG) ?? 0;
  const noVolCount = counts.get(NO_VOL_MSG) ?? 0;
  if (noLiqCount >= 2 && noVolCount >= 2) {
    hoistedExact.add(NO_LIQ_MSG);
    hoistedExact.add(NO_VOL_MSG);
    footnotes.push(
      "Blank liquidity or 24h volume means none was reported by GeckoTerminal."
    );
  } else if (noLiqCount >= 2) {
    hoistedExact.add(NO_LIQ_MSG);
    footnotes.push("Blank liquidity means none was reported by GeckoTerminal.");
  } else if (noVolCount >= 2) {
    hoistedExact.add(NO_VOL_MSG);
    footnotes.push("Blank 24h volume means none was reported by GeckoTerminal.");
  }

  if ((counts.get(NO_HOLDERS_MSG) ?? 0) >= 2) {
    hoistedExact.add(NO_HOLDERS_MSG);
    footnotes.push(
      "Some chains returned no holder history from the source."
    );
  }

  if ((counts.get(SHORT_HISTORY_MSG) ?? 0) >= 2) {
    hoistedExact.add(SHORT_HISTORY_MSG);
    footnotes.push(
      "Blank 90d change means fewer than 90 days of holder history in this snapshot."
    );
  }

  for (const [reason, count] of counts.entries()) {
    if (count < 2) continue;
    if (hoistedExact.has(reason)) continue;
    if (
      hoistFetchPolicy &&
      (OUTSIDE_TOP_SIDES_RE.test(reason) || BELOW_LIQ_FLOOR_RE.test(reason))
    ) {
      continue;
    }
    hoistedExact.add(reason);
    footnotes.push(`${reason} (${count} chains).`);
  }

  return {
    footnotes,
    isHoisted: (reason: string) =>
      hoistedExact.has(reason) ||
      (hoistFetchPolicy &&
        (OUTSIDE_TOP_SIDES_RE.test(reason) || BELOW_LIQ_FLOOR_RE.test(reason))),
  };
}

export interface MintFinding {
  /** "problem" is reserved for a wrong contract or a failed read. */
  tone: "ok" | "problem" | "plain";
  title: string;
  detail: string;
}

export function describeMint(mint: SolanaMintCheck | null): MintFinding {
  if (!mint) {
    return { tone: "plain", title: "Not inspected", detail: "This snapshot has no read of the Solana mint." };
  }
  if (mint.error) {
    return { tone: "problem", title: "The mint could not be read", detail: mint.error };
  }
  if (mint.bridge.kind === "wormhole-portal") {
    const chain = mint.bridge.originChainName ?? `Wormhole chain ${mint.bridge.originChainId}`;
    if (mint.bridge.matchesCoingecko === true) {
      return {
        tone: "ok",
        title: "Verified Wormhole token",
        detail: `Its Wormhole record names the same ${chain} contract that CoinGecko lists.`,
      };
    }
    if (mint.bridge.matchesCoingecko === false) {
      return {
        tone: "problem",
        title: "Wormhole names a different contract",
        detail: `Its Wormhole record points to ${formatAddress(mint.bridge.originAddress, 6, 6)} on ${chain}. CoinGecko lists another ${chain} contract for this token.`,
      };
    }
    return {
      tone: "plain",
      title: "Wormhole token",
      detail: `Its record names ${chain}, but CoinGecko lists no contract there to compare with.`,
    };
  }
  if (mint.bridge.kind === "fixed-supply") {
    return {
      tone: "plain",
      title: "Fixed supply",
      detail: "The mint authority is revoked, so no more can be created on Solana.",
    };
  }
  const owner = mint.bridge.authorityOwnerLabel;
  return {
    tone: "plain",
    title: "The issuer can mint more",
    detail: !owner
      ? "Someone holds the mint authority. We could not identify the program behind it."
      : owner === "SPL Token"
        ? "The mint authority is an SPL Token multisig account."
        : `The mint authority is controlled by ${owner}.`,
  };
}
