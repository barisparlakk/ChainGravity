import type { Iso, Origin, SolanaMintCheck } from "../types";
import { getWormholeChainInfo } from "../solana/wormhole";

export interface ResolveOriginInput {
  mint: SolanaMintCheck | null;
  primaryPlatform: string | null;
  earliestPoolByNetwork: Record<string, Iso | null>;
  networkToPlatform: Record<string, string>;
}

function shortenAddress(address: string): string {
  if (address.length <= 12) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

function parseIsoMs(iso: Iso | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

export function resolveOrigin(input: ResolveOriginInput): Origin {
  const { mint, primaryPlatform, earliestPoolByNetwork, networkToPlatform } =
    input;

  let earliestAll: { network: string; iso: Iso; ms: number } | null = null;
  let earliestOther: { network: string; iso: Iso; ms: number } | null = null;
  let earliestSolanaMs: number | null = null;

  for (const [network, iso] of Object.entries(earliestPoolByNetwork)) {
    const ms = parseIsoMs(iso);
    if (ms === null || !iso) continue;

    if (
      earliestAll === null ||
      ms < earliestAll.ms ||
      (ms === earliestAll.ms && network.localeCompare(earliestAll.network) < 0)
    ) {
      earliestAll = { network, iso, ms };
    }

    if (network === "solana") {
      earliestSolanaMs = ms;
    } else if (
      earliestOther === null ||
      ms < earliestOther.ms ||
      (ms === earliestOther.ms && network.localeCompare(earliestOther.network) < 0)
    ) {
      earliestOther = { network, iso, ms };
    }
  }

  let platform: string | null;
  let evidence: Origin["evidence"];
  let detail: string;

  if (mint?.bridge.kind === "wormhole-portal") {
    const bridge = mint.bridge;
    const chainInfo = getWormholeChainInfo(bridge.originChainId);
    platform = chainInfo?.platform ?? null;
    evidence = "wormhole-meta";
    const chainLabel = bridge.originChainName
      ? `chain ${bridge.originChainId} (${bridge.originChainName})`
      : `chain ${bridge.originChainId}`;
    detail = `Wormhole WrappedMeta: ${chainLabel}, ${shortenAddress(bridge.originAddress)}`;
  } else if (primaryPlatform && primaryPlatform.trim().length > 0) {
    platform = primaryPlatform.trim();
    evidence = "coingecko-primary-platform";
    detail = `Coingecko primary platform: ${platform}`;
  } else if (earliestAll !== null) {
    platform = networkToPlatform[earliestAll.network] ?? null;
    evidence = "earliest-pool";
    detail = `Earliest top pool: ${earliestAll.network}, ${earliestAll.iso.slice(0, 10)}`;
  } else {
    platform = null;
    evidence = "unknown";
    detail =
      "No Wormhole metadata, Coingecko primary platform, or pool creation date available";
  }

  let disputed = false;
  if (
    evidence !== "unknown" &&
    earliestSolanaMs !== null &&
    earliestOther !== null &&
    earliestSolanaMs !== earliestOther.ms
  ) {
    const earliestPoolIsSolana = earliestSolanaMs < earliestOther.ms;
    const chosenIsSolana = platform === "solana";
    disputed = earliestPoolIsSolana !== chosenIsSolana;
  }

  return {
    platform,
    evidence,
    detail,
    earliestPoolByNetwork: { ...earliestPoolByNetwork },
    disputed,
  };
}
