import type { Headline, Regime, TokenReport } from "../types";

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

function isGhostAtCutoff(report: TokenReport, cutoff: number): boolean {
  const liq = report.metrics.solLiquidityShare;
  if (liq === null) return false;
  const vol = report.metrics.solVolumeShare24h ?? 0;
  return liq < cutoff && vol < cutoff;
}

export function computeRegimeCounts(
  reports: readonly TokenReport[],
): Record<Regime, number> {
  const counts: Record<Regime, number> = {
    "moved-in": 0,
    outpost: 0,
    "ghost-bridge": 0,
    "solana-native": 0,
    "insufficient-data": 0,
  };

  for (const report of reports) {
    counts[report.regime]++;
  }

  return counts;
}

export function computeHeadline(reports: readonly TokenReport[]): Headline {
  const inScope = reports.filter(
    (r) =>
      r.group === "crypto" &&
      r.regime !== "solana-native" &&
      r.regime !== "insufficient-data",
  );

  const studied = inScope.length;
  let ghostAt1pct = 0;
  let ghostAt2pct = 0;
  let ghostAt5pct = 0;
  let movedIn = 0;
  let outposts = 0;
  let verifiedWormholeGhosts = 0;
  let verifiedWormholeGhostBridgedUsd = 0;
  let verifiedWormholeGhostSolLiquidityUsd = 0;

  const liqSharesPct: number[] = [];

  for (const report of inScope) {
    if (isGhostAtCutoff(report, 0.01)) ghostAt1pct++;
    if (isGhostAtCutoff(report, 0.02)) ghostAt2pct++;
    if (isGhostAtCutoff(report, 0.05)) ghostAt5pct++;

    if (report.regime === "moved-in") movedIn++;
    if (report.regime === "outpost") outposts++;

    if (report.metrics.solLiquidityShare !== null) {
      liqSharesPct.push(report.metrics.solLiquidityShare * 100);
    }

    if (
      report.regime === "ghost-bridge" &&
      report.mint?.bridge.kind === "wormhole-portal"
    ) {
      verifiedWormholeGhosts++;
      verifiedWormholeGhostBridgedUsd += report.metrics.bridgedValueUsd ?? 0;
      verifiedWormholeGhostSolLiquidityUsd += report.solana.liquidityUsd ?? 0;
    }
  }

  const rawMedian = median(liqSharesPct);
  const medianSolLiquiditySharePct =
    rawMedian !== null ? Math.round(rawMedian * 10) / 10 : 0;

  const numbers: Record<string, number> = {
    studied,
    ghostAt1pct,
    ghostAt2pct,
    ghostAt5pct,
    movedIn,
    outposts,
    medianSolLiquiditySharePct,
    verifiedWormholeGhosts,
    verifiedWormholeGhostBridgedUsd: Math.round(verifiedWormholeGhostBridgedUsd),
    verifiedWormholeGhostSolLiquidityUsd: Math.round(
      verifiedWormholeGhostSolLiquidityUsd,
    ),
  };

  const text = `Of ${studied} tokens that expanded to Solana from another chain, ${ghostAt2pct} are ghost bridges: Solana holds under 2% of their DEX liquidity and trading. The median token keeps ${medianSolLiquiditySharePct.toFixed(1)}% of its liquidity on Solana.`;

  return {
    text,
    numbers,
    scope: "group=crypto, regime∉{solana-native, insufficient-data}",
  };
}
