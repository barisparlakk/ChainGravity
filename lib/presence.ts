import type { Regime, TokenMetrics } from "./types";

/**
 * A token's presence on Solana is the higher of its liquidity share and its 24h volume share.
 * It lines up with the regime rules: a ghost bridge is under the ghost cutoff on both, and a
 * token that moved in is past the moved-in cutoff on at least one.
 */
export function presenceOf(
  metrics: Pick<TokenMetrics, "solLiquidityShare" | "solVolumeShare24h">
): number | null {
  const shares = [metrics.solLiquidityShare, metrics.solVolumeShare24h].filter(
    (v): v is number => typeof v === "number" && Number.isFinite(v)
  );
  if (shares.length === 0) return null;
  return Math.min(1, Math.max(0, ...shares));
}

/** Power scale: keeps a true zero while giving the crowded low end enough room. */
const EXPONENT = 0.3;

/** Maps a 0..1 share to a 0..1 position on the presence axis. */
export function presenceX(share: number): number {
  return Math.pow(Math.min(1, Math.max(0, share)), EXPONENT);
}

export const PRESENCE_TICKS = [0, 0.001, 0.005, 0.02, 0.05, 0.1, 0.25, 0.5, 1] as const;

export interface PileInput {
  id: string;
  presence: number;
  /** Heavier tokens settle closer to the axis. */
  weight: number;
}

export interface PilePosition {
  id: string;
  /** Centre of the logo, 0..1 of the plot width. */
  x: number;
  /** 0 is the lane resting on the axis. */
  lane: number;
}

/**
 * Stacks logos upward from the axis without overlaps. `cell` is the logo slot width as a
 * fraction of the plot. Logos are nudged at most half a slot so none straddles a cutoff line.
 */
export function pileTokens(
  items: PileInput[],
  cell: number,
  cutoffs: number[]
): { positions: PilePosition[]; lanes: number } {
  const edges = [0, ...cutoffs.map(presenceX), 1];
  const lanes: number[][] = [];
  const positions: PilePosition[] = [];

  const byWeight = [...items].sort(
    (a, b) => b.weight - a.weight || a.id.localeCompare(b.id)
  );
  for (const item of byWeight) {
    let zone = 0;
    while (zone < cutoffs.length && item.presence >= cutoffs[zone]) zone++;
    const min = edges[zone] + cell / 2;
    const max = edges[zone + 1] - cell / 2;
    const x = Math.min(Math.max(presenceX(item.presence), min), Math.max(min, max));

    let lane = 0;
    while (lanes[lane]?.some((taken) => Math.abs(taken - x) < cell - 1e-9)) lane++;
    (lanes[lane] ??= []).push(x);
    positions.push({ id: item.id, x, lane });
  }
  return { positions, lanes: lanes.length };
}

const REGIME_ORDER: Regime[] = [
  "ghost-bridge",
  "outpost",
  "moved-in",
  "solana-native",
  "insufficient-data",
];

export function regimeOrder(regime: Regime): number {
  return REGIME_ORDER.indexOf(regime);
}
