import type { Thresholds } from "../types";

export const DEFAULT_THRESHOLDS: Thresholds = {
  ghostMaxShare: 0.02,
  movedInMinShare: 0.25,
  fadingHolderDrop: -0.1,
  minHomeLiquidityUsd: 50_000,
  minSideLiquidityUsd: 10_000,
  universeTopN: 250,
};

export const UNIVERSE_RULE =
  "Candidates: Coingecko coins with a non-empty solana address and at least one other non-empty address on a platform mapped to an onchain network. Ranked by market cap; the top 250 with a market cap are examined. A coin is included if its Solana mint is a valid SPL or Token-2022 mint per Solana RPC and its origin side has at least $50,000 of DEX liquidity: for a token that originated on Solana that is the Solana side, otherwise at least one non-Solana side. Origin is decided by Wormhole metadata, then Coingecko's primary platform, then the earliest pool. Every exclusion is listed with its reason.";
