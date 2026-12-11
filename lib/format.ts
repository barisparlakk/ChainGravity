import type {
  BridgeCheck,
  Group,
  Origin,
  Regime,
  SolanaMintCheck,
  Thresholds,
} from "./types";

export type RegimeRuleThresholds = Pick<
  Thresholds,
  "ghostMaxShare" | "movedInMinShare" | "fadingHolderDrop"
>;

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const PLATFORM_NAMES: Record<string, string> = {
  solana: "Solana",
  ethereum: "Ethereum",
  "arbitrum-one": "Arbitrum",
  "optimistic-ethereum": "Optimism",
  "polygon-pos": "Polygon",
  "binance-smart-chain": "BNB Chain",
  base: "Base",
  avalanche: "Avalanche",
  fantom: "Fantom",
  gnosis: "Gnosis",
  celo: "Celo",
  linea: "Linea",
  scroll: "Scroll",
  zksync: "zkSync Era",
  blast: "Blast",
  mantle: "Mantle",
  sui: "Sui",
  aptos: "Aptos",
  tron: "Tron",
  near: "NEAR",
  ton: "TON",
  eth: "Ethereum",
  bsc: "BNB Chain",
  arbitrum: "Arbitrum",
  optimism: "Optimism",
  polygon: "Polygon",
  avax: "Avalanche",
  polygon_pos: "Polygon",
  ftm: "Fantom",
  xdai: "Gnosis",
  cro: "Cronos",
  "sui-network": "Sui",
  "starknet-alpha": "Starknet",
  "sei-evm": "Sei",
  "x-layer": "X Layer",
};

export function formatPlatform(platform: string | null | undefined): string {
  if (!platform) return "Unknown";
  const key = platform.toLowerCase();
  if (PLATFORM_NAMES[key]) return PLATFORM_NAMES[key];
  return platform
    .split(/[-_]/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatOriginEvidence(evidence: Origin["evidence"]): string {
  switch (evidence) {
    case "wormhole-meta":
      return "Wormhole-verified";
    case "coingecko-primary-platform":
      return "per CoinGecko listing";
    case "earliest-pool":
      return "earliest pool";
    case "unknown":
      return "unknown";
  }
}

export function formatGroup(group: Group): string {
  switch (group) {
    case "crypto":
      return "Crypto";
    case "stablecoin":
      return "Stablecoin";
    case "tokenized-asset":
      return "Tokenized asset";
    case "liquid-staking":
      return "Liquid staking";
    case "wrapped":
      return "Wrapped";
  }
}

/** The same group as a plural noun, for running text. */
export function formatGroupNoun(group: Group): string {
  switch (group) {
    case "crypto":
      return "crypto tokens";
    case "stablecoin":
      return "stablecoins";
    case "tokenized-asset":
      return "tokenized assets";
    case "liquid-staking":
      return "liquid staking tokens";
    case "wrapped":
      return "wrapped coins";
  }
}

export function formatRegime(regime: Regime): string {
  switch (regime) {
    case "ghost-bridge":
      return "Ghost bridge";
    case "outpost":
      return "Outpost";
    case "moved-in":
      return "Moved in";
    case "solana-native":
      return "Solana-native";
    case "insufficient-data":
      return "Insufficient data";
  }
}

/** "17 ghost bridges", "1 outpost", "18 moved in". */
export function formatRegimeCount(regime: Regime, count: number): string {
  const one = count === 1;
  switch (regime) {
    case "ghost-bridge":
      return `${count} ghost ${one ? "bridge" : "bridges"}`;
    case "outpost":
      return `${count} ${one ? "outpost" : "outposts"}`;
    case "moved-in":
      return `${count} moved in`;
    case "solana-native":
      return `${count} started on Solana`;
    case "insufficient-data":
      return `${count} without enough data`;
  }
}

/**
 * The classification rule for a regime, in plain words. Mirrors
 * lib/pipeline/regime.ts: liquidity and 24h volume both count, not liquidity alone.
 */
export function formatRegimeRule(regime: Regime, thresholds: RegimeRuleThresholds): string {
  const ghost = formatThresholdPct(thresholds.ghostMaxShare);
  const movedIn = formatThresholdPct(thresholds.movedInMinShare);
  const fading = formatThresholdPct(Math.abs(thresholds.fadingHolderDrop));
  switch (regime) {
    case "ghost-bridge":
      return `Solana holds under ${ghost} of the token's DEX liquidity and under ${ghost} of its 24h DEX volume.`;
    case "moved-in":
      return `Solana holds ${movedIn} or more of the token's DEX liquidity or of its 24h DEX volume, and Solana holders have not fallen more than ${fading} in 90 days.`;
    case "outpost":
      return `Solana holds at least ${ghost} of the token's DEX liquidity or of its 24h DEX volume, but either stays below ${movedIn} on both or its Solana holders fell more than ${fading} in 90 days.`;
    case "solana-native":
      return "The token started on Solana. Shown for comparison and left out of the headline.";
    case "insufficient-data":
      return "Solana liquidity, or total liquidity across chains, could not be measured in this snapshot.";
  }
}

export function formatVerdict(regime: Regime): string {
  switch (regime) {
    case "ghost-bridge":
      return "No, it is a ghost bridge.";
    case "moved-in":
      return "Yes, it moved in.";
    case "outpost":
      return "Partly, it has an outpost.";
    case "solana-native":
      return "It started here.";
    case "insufficient-data":
      return "There is not enough data to say.";
  }
}

/** `fadingHolderDrop` is the (negative) threshold from the snapshot, e.g. -0.1. */
export function formatFlag(flag: string, fadingHolderDrop: number): string {
  switch (flag) {
    case "fading":
      return `Solana holders fell by more than ${formatThresholdPct(Math.abs(fadingHolderDrop))} over the past 90 days.`;
    case "origin-disputed":
      return "Origin evidence disagrees on whether this token started on Solana.";
    case "no-solana-pools":
      return "No active DEX liquidity pools were found on Solana in this snapshot.";
    default:
      return flag.replace(/[-_]/g, " ");
  }
}

export function formatShare(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  const pct = value * 100;
  if (pct === 0) return "0%";
  if (pct < 0.1) return "<0.1%";
  if (pct < 10) return `${pct.toFixed(1)}%`;
  if (pct >= 99.95) return "100%";
  return `${pct.toFixed(1)}%`;
}

export function formatThresholdPct(value: number): string {
  const pct = value * 100;
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
}

export function formatSignedPct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  const pct = value * 100;
  if (Math.abs(pct) < 0.05) return "0.0%";
  const sign = pct > 0 ? "+" : "";
  if (Math.abs(pct) >= 100) return `${sign}${Math.round(pct)}%`;
  return `${sign}${pct.toFixed(1)}%`;
}

export function formatUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs === 0) return "$0";
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 10_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  if (abs >= 1) {
    return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
  }
  return value < 0 ? ">-$1" : "<$1";
}

export function formatPrice(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  if (value >= 100) return `$${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  if (value >= 1) return `$${value.toFixed(2)}`;
  if (value >= 0.01) return `$${value.toFixed(4)}`;
  if (value >= 0.0001) return `$${value.toFixed(6)}`;
  if (value <= 0) return "$0";
  // Keep four significant digits so micro-priced tokens never render as $0.000000.
  const decimals = Math.min(20, 3 - Math.floor(Math.log10(value)));
  return `$${value.toFixed(decimals)}`;
}

export function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (Math.abs(value) >= 10_000) return `${(value / 1_000).toFixed(1)}K`;
  return Math.round(value).toLocaleString("en-US");
}

export function formatExactInt(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return Math.round(value).toLocaleString("en-US");
}

export function formatSupply(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  if (value >= 1_000_000_000_000) return `${(value / 1_000_000_000_000).toFixed(2)}T`;
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

export function formatMultiple(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  if (value >= 100) return `${Math.round(value).toLocaleString("en-US")}×`;
  return `${value.toFixed(1)}×`;
}

export function formatAddress(addr: string, start = 6, end = 4): string {
  if (addr.length <= start + end + 2) return addr;
  return `${addr.slice(0, start)}…${addr.slice(-end)}`;
}

export function formatUtcDateTime(iso: string | null | undefined): string {
  if (!iso) return "Unknown";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = d.getUTCDate();
  const month = MONTHS[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${day} ${month} ${year}, ${hh}:${mm} UTC`;
}

export function formatUtcDate(iso: string | null | undefined): string {
  if (!iso) return "Unknown";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  // Upstream uses the Unix epoch as a placeholder when it has no date.
  if (d.getTime() === 0) return "Unknown";
  const day = d.getUTCDate();
  const month = MONTHS[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

export function formatAxisDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = d.getUTCDate();
  const month = MONTHS[d.getUTCMonth()];
  return `${day} ${month}`;
}

export function formatProgramName(program: SolanaMintCheck["program"]): string {
  switch (program) {
    case "spl-token":
      return "SPL Token";
    case "token-2022":
      return "Token-2022";
    case "other":
      return "Other program";
  }
}

export function formatBridgeShort(mint: SolanaMintCheck | null): string {
  if (!mint) return "Not checked";
  if (mint.error) return "Check unavailable";
  return formatBridgeKindShort(mint.bridge);
}

export function formatBridgeKindShort(bridge: BridgeCheck): string {
  switch (bridge.kind) {
    case "wormhole-portal":
      return "Wormhole wrap, verified";
    case "fixed-supply":
      return "Fixed supply";
    case "authority": {
      const owner = bridge.authorityOwnerLabel ?? "";
      if (owner === "System Program (wallet)") return "Mint held by a wallet";
      if (owner.startsWith("Squads")) return "Mint held by a Squads multisig";
      return "Issuer-controlled mint";
    }
  }
}

/** Plain-words sentence for the token page. Exact addresses are shown separately. */
export function formatBridgeSentence(bridge: BridgeCheck): string {
  switch (bridge.kind) {
    case "wormhole-portal": {
      const chainLabel =
        bridge.originChainName ?? `Wormhole chain ${bridge.originChainId}`;
      const shortOrigin = formatAddress(bridge.originAddress);
      let matchClause =
        "CoinGecko lists no contract on that chain to compare against";
      if (bridge.matchesCoingecko === true) {
        matchClause = `matches CoinGecko's ${chainLabel} contract`;
      } else if (bridge.matchesCoingecko === false) {
        matchClause = `does not match CoinGecko's ${chainLabel} contract`;
      }
      return `Wormhole Portal wrap of ${chainLabel} ${shortOrigin}, ${matchClause}.`;
    }
    case "fixed-supply":
      return "Fixed supply: nobody holds the right to mint more of it on Solana.";
    case "authority": {
      const who = formatBridgeKindShort(bridge);
      if (who === "Mint held by a wallet") {
        return "Someone can still mint more of it on Solana: the mint is held by a plain wallet.";
      }
      if (who === "Mint held by a Squads multisig") {
        return "Someone can still mint more of it on Solana: the mint is held by a Squads multisig.";
      }
      return "Someone can still mint more of it on Solana: the issuer controls the mint.";
    }
  }
}

/**
 * Snapshot sentences are written by the pipeline with its own vocabulary (field names,
 * chain ids, enum values). This rewrites them into plain words for display only.
 */
export function plain(text: string): string {
  let out = text;
  out = out.replace(
    /No non-Solana side has liquidityUsd >= (\$[\d,.]+[KMB]?) \(max: ([^)]+)\)/,
    (_m, floor: string, max: string) =>
      `No chain besides Solana has ${floor} of DEX liquidity (highest: ${max === "none" ? "none found" : max})`
  );
  out = out.replace(
    /Token endpoint returned no total_reserve_in_usd/,
    "GeckoTerminal reports no liquidity figure for this token"
  );
  out = out.replace(
    /Token endpoint returned no 24h volume/,
    "GeckoTerminal reports no 24h volume for this token"
  );
  out = out.replace(/holders_chart returned no points/, "No holder history available");
  out = out.replace(/ohlcv\/day unavailable \(\d+\)/, "No daily volume history available");
  out = out.replace(/\(outside top (\d+) sides\)/, "(outside the $1 chains with the most liquidity)");
  out = out.replace(/Token not indexed by GeckoTerminal \(\d+\)/, "Token not indexed by GeckoTerminal");
  out = out.replace(
    /Coingecko primary platform: ([a-z0-9_-]+)/gi,
    (_m, platform: string) => `CoinGecko lists ${formatPlatform(platform)} as its primary chain`
  );
  out = out.replace(
    /Earliest top pool: ([a-z0-9_-]+), (\d{4}-\d{2}-\d{2})/,
    (_m, net: string, date: string) => `Earliest top pool: ${formatPlatform(net)}, ${date}`
  );
  out = out.replace(/Wormhole WrappedMeta:/, "Wormhole wrapped-token record:");
  out = out.replace(/moved-in line/g, "moved in line");
  out = out.replace(/liquidityUsd/g, "liquidity");
  return out.replace(/Coingecko/g, "CoinGecko").replace(/Geckoterminal/g, "GeckoTerminal");
}

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL;
  if (!raw) return "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}
