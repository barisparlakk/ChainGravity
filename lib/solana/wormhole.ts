import { PublicKey } from "@solana/web3.js";
import { WORMHOLE_TOKEN_BRIDGE_PROGRAM } from "./known-programs";

export const WORMHOLE_MINT_SIGNER =
  "BCD75RNBHrJJpW4dXVagL5mPjzRLnVZq4YirJdjEYMV7";

export const WRAPPED_META_SIZE = 35;

export interface WormholeChainInfo {
  chainId: number;
  platform: string;
  name: string;
  isEvm: boolean;
}

export const WORMHOLE_CHAINS: Readonly<Record<number, WormholeChainInfo>> = {
  2: {
    chainId: 2,
    platform: "ethereum",
    name: "Ethereum",
    isEvm: true,
  },
  4: {
    chainId: 4,
    platform: "binance-smart-chain",
    name: "BNB Smart Chain",
    isEvm: true,
  },
  5: {
    chainId: 5,
    platform: "polygon-pos",
    name: "Polygon",
    isEvm: true,
  },
  6: {
    chainId: 6,
    platform: "avalanche",
    name: "Avalanche",
    isEvm: true,
  },
  10: {
    chainId: 10,
    platform: "fantom",
    name: "Fantom",
    isEvm: true,
  },
  23: {
    chainId: 23,
    platform: "arbitrum-one",
    name: "Arbitrum",
    isEvm: true,
  },
  24: {
    chainId: 24,
    platform: "optimistic-ethereum",
    name: "Optimism",
    isEvm: true,
  },
  30: {
    chainId: 30,
    platform: "base",
    name: "Base",
    isEvm: true,
  },
};

export interface DecodedWormholeMeta {
  originChainId: number;
  originChainName: string | null;
  originPlatform: string | null;
  originAddress: string;
  originalDecimals: number;
}

export function getWormholeChainInfo(chainId: number): WormholeChainInfo | null {
  return WORMHOLE_CHAINS[chainId] ?? null;
}

export function deriveWrappedMetaPda(mintAddress: string): string {
  const mintPubkey = new PublicKey(mintAddress);
  const bridgePubkey = new PublicKey(WORMHOLE_TOKEN_BRIDGE_PROGRAM);
  const [pda] = PublicKey.findProgramAddressSync(
    [Buffer.from("meta"), mintPubkey.toBuffer()],
    bridgePubkey,
  );
  return pda.toBase58();
}

export function decodeWormholeWrappedMeta(
  data: Uint8Array | Buffer,
): DecodedWormholeMeta | null {
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
  if (buf.length !== WRAPPED_META_SIZE) {
    return null;
  }

  const originChainId = buf.readUInt16LE(0);
  const rawAddress = buf.subarray(2, 34);
  const originalDecimals = buf.readUInt8(34);
  const chainInfo = getWormholeChainInfo(originChainId);

  const originAddress = chainInfo?.isEvm
    ? `0x${rawAddress.subarray(12, 32).toString("hex")}`
    : `0x${rawAddress.toString("hex")}`;

  return {
    originChainId,
    originChainName: chainInfo?.name ?? null,
    originPlatform: chainInfo?.platform ?? null,
    originAddress,
    originalDecimals,
  };
}

export function matchesCoingeckoAddress(
  meta: DecodedWormholeMeta,
  detailPlatforms: Readonly<
    Record<string, { contract_address?: string | null } | undefined>
  >,
): boolean | null {
  if (!meta.originPlatform) return null;
  const cgAddr = detailPlatforms[meta.originPlatform]?.contract_address?.trim();
  if (!cgAddr) return null;
  return cgAddr.toLowerCase() === meta.originAddress.toLowerCase();
}
