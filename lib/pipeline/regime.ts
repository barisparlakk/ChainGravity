import type { ChainSide, Origin, Regime, Thresholds, TokenMetrics } from "../types";
import { DEFAULT_THRESHOLDS } from "./constants";

export interface ClassifyRegimeInput {
  symbol: string;
  origin: Origin;
  solana: ChainSide;
  metrics: TokenMetrics;
  hasNoSolanaPools: boolean;
  thresholds?: Thresholds;
}

export interface RegimeClassification {
  regime: Regime;
  regimeReasons: string[];
  flags: string[];
}

function formatSharePct(share: number): string {
  const pct = share * 100;
  if (pct > 0 && pct < 0.05) return "<0.1%";
  return `${pct.toFixed(1)}%`;
}

function formatThresholdPct(threshold: number): string {
  const pct = threshold * 100;
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
}

export function classifyRegime(
  input: ClassifyRegimeInput,
): RegimeClassification {
  const {
    symbol,
    origin,
    solana,
    metrics,
    hasNoSolanaPools,
    thresholds = DEFAULT_THRESHOLDS,
  } = input;

  const sym = symbol.toUpperCase();
  const isFading =
    metrics.solHolderGrowth90d !== null &&
    metrics.solHolderGrowth90d < thresholds.fadingHolderDrop;

  const flags: string[] = [];
  if (isFading) flags.push("fading");
  if (hasNoSolanaPools) flags.push("no-solana-pools");
  if (origin.disputed) flags.push("origin-disputed");
  if (origin.evidence === "unknown") flags.push("origin-unknown");

  const reasons: string[] = [];

  if (origin.platform === "solana") {
    reasons.push(`Origin is Solana (${origin.detail})`);
    if (metrics.solLiquidityShare !== null) {
      reasons.push(
        `Solana holds ${formatSharePct(metrics.solLiquidityShare)} of ${sym}'s DEX liquidity`,
      );
    }
    return { regime: "solana-native", regimeReasons: reasons, flags };
  }

  if (solana.liquidityUsd === null) {
    reasons.push(
      `Solana DEX liquidity could not be fetched for ${sym} (upstream request failed)`,
    );
    return { regime: "insufficient-data", regimeReasons: reasons, flags };
  }

  if (metrics.solLiquidityShare === null) {
    reasons.push(
      `Total DEX liquidity across compared chains is $0 for ${sym}`,
    );
    return { regime: "insufficient-data", regimeReasons: reasons, flags };
  }

  const liqShare = metrics.solLiquidityShare;
  const volShare = metrics.solVolumeShare24h;
  const effectiveVolShare = volShare ?? 0;

  if (
    liqShare < thresholds.ghostMaxShare &&
    effectiveVolShare < thresholds.ghostMaxShare
  ) {
    reasons.push(
      `Solana holds ${formatSharePct(liqShare)} of ${sym}'s DEX liquidity (ghost line: ${formatThresholdPct(thresholds.ghostMaxShare)})`,
    );
    if (volShare !== null) {
      reasons.push(
        `Solana holds ${formatSharePct(volShare)} of ${sym}'s 24h DEX volume (ghost line: ${formatThresholdPct(thresholds.ghostMaxShare)})`,
      );
    } else {
      reasons.push(`Solana has no 24h DEX volume recorded for ${sym}`);
    }
    return { regime: "ghost-bridge", regimeReasons: reasons, flags };
  }

  const meetsMovedInShare =
    liqShare >= thresholds.movedInMinShare ||
    (volShare !== null && volShare >= thresholds.movedInMinShare);

  if (meetsMovedInShare && !isFading) {
    if (liqShare >= thresholds.movedInMinShare) {
      reasons.push(
        `Solana holds ${formatSharePct(liqShare)} of ${sym}'s DEX liquidity (moved-in line: ${formatThresholdPct(thresholds.movedInMinShare)})`,
      );
    }
    if (volShare !== null && volShare >= thresholds.movedInMinShare) {
      reasons.push(
        `Solana holds ${formatSharePct(volShare)} of ${sym}'s 24h DEX volume (moved-in line: ${formatThresholdPct(thresholds.movedInMinShare)})`,
      );
    }
    if (metrics.solHolderGrowth90d !== null) {
      const sign = metrics.solHolderGrowth90d >= 0 ? "+" : "";
      reasons.push(
        `Solana holders changed ${sign}${(metrics.solHolderGrowth90d * 100).toFixed(1)}% over 90 days`,
      );
    }
    return { regime: "moved-in", regimeReasons: reasons, flags };
  }

  reasons.push(
    `Solana holds ${formatSharePct(liqShare)} of ${sym}'s DEX liquidity`,
  );
  if (volShare !== null) {
    reasons.push(
      `Solana holds ${formatSharePct(volShare)} of ${sym}'s 24h DEX volume`,
    );
  }
  if (meetsMovedInShare && isFading && metrics.solHolderGrowth90d !== null) {
    reasons.push(
      `Solana holders fell ${Math.abs(metrics.solHolderGrowth90d * 100).toFixed(1)}% over 90 days (fading cutoff: ${Math.abs(thresholds.fadingHolderDrop * 100).toFixed(0)}%)`,
    );
  }

  return { regime: "outpost", regimeReasons: reasons, flags };
}
