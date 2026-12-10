import type { ChainSide, SolanaMintCheck, TokenMetrics } from "../types";

const DAY_MS = 86_400_000;

export interface ComputeMetricsInput {
  solana: ChainSide;
  others: readonly ChainSide[];
  mint: SolanaMintCheck | null;
}

function holderGrowth90d(side: ChainSide | undefined): number | null {
  if (!side?.holders) return null;
  const { latest, d90 } = side.holders;
  if (latest === null || d90 === null || d90 <= 0) return null;
  return latest / d90 - 1;
}

function computeVolumeWindowShares(
  solana: ChainSide,
  allSides: readonly ChainSide[],
): { solVolumeShare30d: number | null; solVolumeSharePrev30d: number | null } {
  if (!solana.dailyVolume || solana.dailyVolume.length === 0) {
    return { solVolumeShare30d: null, solVolumeSharePrev30d: null };
  }

  const volSides = allSides.filter(
    (s) => s.dailyVolume !== null && s.dailyVolume.length > 0,
  );
  if (volSides.length < 2) {
    return { solVolumeShare30d: null, solVolumeSharePrev30d: null };
  }

  let latestDay = -Infinity;
  const sideDayPoints = volSides.map((side) => {
    const points: Array<{ day: number; volume: number }> = [];
    for (const [iso, volume] of side.dailyVolume!) {
      const ms = Date.parse(iso);
      if (!Number.isFinite(ms) || !Number.isFinite(volume)) continue;
      const day = Math.floor(ms / DAY_MS);
      if (day > latestDay) latestDay = day;
      points.push({ day, volume });
    }
    return { isSolana: side.isSolana, points };
  });

  if (!Number.isFinite(latestDay)) {
    return { solVolumeShare30d: null, solVolumeSharePrev30d: null };
  }

  const curStart = latestDay - 29;
  const prevEnd = latestDay - 30;
  const prevStart = latestDay - 59;

  let solCur = 0;
  let totalCur = 0;
  let solPrev = 0;
  let totalPrev = 0;

  for (const side of sideDayPoints) {
    for (const pt of side.points) {
      if (pt.day >= curStart && pt.day <= latestDay) {
        totalCur += pt.volume;
        if (side.isSolana) solCur += pt.volume;
      } else if (pt.day >= prevStart && pt.day <= prevEnd) {
        totalPrev += pt.volume;
        if (side.isSolana) solPrev += pt.volume;
      }
    }
  }

  return {
    solVolumeShare30d: totalCur > 0 ? solCur / totalCur : null,
    solVolumeSharePrev30d: totalPrev > 0 ? solPrev / totalPrev : null,
  };
}

export function computeMetrics(input: ComputeMetricsInput): TokenMetrics {
  const { solana, others, mint } = input;
  const allSides: ChainSide[] = [solana, ...others];

  const sidesWithLiq = allSides.filter((s) => s.liquidityUsd !== null);
  const chainsCompared = sidesWithLiq.length;

  let solLiquidityShare: number | null = null;
  if (solana.liquidityUsd !== null) {
    const totalLiq = sidesWithLiq.reduce(
      (sum, s) => sum + (s.liquidityUsd ?? 0),
      0,
    );
    solLiquidityShare = totalLiq > 0 ? solana.liquidityUsd / totalLiq : null;
  }

  const sidesWithVol = allSides.filter((s) => s.volume24hUsd !== null);
  let solVolumeShare24h: number | null = null;
  if (solana.volume24hUsd !== null) {
    const totalVol = sidesWithVol.reduce(
      (sum, s) => sum + (s.volume24hUsd ?? 0),
      0,
    );
    solVolumeShare24h = totalVol > 0 ? solana.volume24hUsd / totalVol : null;
  }

  // Holder shares: identical chain set for now and 90d ago.
  // Requires Solana and at least one other chain with both latest and d90.
  const holderSides = allSides.filter(
    (s) =>
      s.holders !== null &&
      s.holders.latest !== null &&
      s.holders.d90 !== null,
  );
  const solInHolderSides = holderSides.some((s) => s.isSolana);

  let holderShareChains: string[] = [];
  let solHolderShare: number | null = null;
  let solHolderShare90dAgo: number | null = null;

  if (solInHolderSides && holderSides.length >= 2) {
    holderShareChains = holderSides.map((s) => s.network);
    const totalNow = holderSides.reduce(
      (sum, s) => sum + (s.holders?.latest ?? 0),
      0,
    );
    const total90d = holderSides.reduce(
      (sum, s) => sum + (s.holders?.d90 ?? 0),
      0,
    );
    const solNow = solana.holders?.latest ?? 0;
    const sol90d = solana.holders?.d90 ?? 0;

    solHolderShare = totalNow > 0 ? solNow / totalNow : null;
    solHolderShare90dAgo = total90d > 0 ? sol90d / total90d : null;
  }

  const solHolderGrowth90d = holderGrowth90d(solana);
  const topOtherWithHolders = others.find(
    (s) => s.holders !== null && s.holders.latest !== null,
  );
  const topOtherHolderGrowth90d = holderGrowth90d(topOtherWithHolders);

  const { solVolumeShare30d, solVolumeSharePrev30d } =
    computeVolumeWindowShares(solana, allSides);

  const solSupplyValueUsd = mint?.supplyValueUsd ?? null;
  const bridgedValueUsd =
    mint?.bridge.kind === "wormhole-portal"
      ? (mint.supplyValueUsd ?? null)
      : null;
  const idleMultiple =
    solSupplyValueUsd !== null &&
    solana.liquidityUsd !== null &&
    solana.liquidityUsd > 0
      ? solSupplyValueUsd / solana.liquidityUsd
      : null;

  return {
    solLiquidityShare,
    solVolumeShare24h,
    solHolderShare,
    solHolderShare90dAgo,
    solHolderGrowth90d,
    topOtherHolderGrowth90d,
    solVolumeShare30d,
    solVolumeSharePrev30d,
    solSupplyValueUsd,
    bridgedValueUsd,
    idleMultiple,
    chainsCompared,
    holderShareChains,
  };
}
