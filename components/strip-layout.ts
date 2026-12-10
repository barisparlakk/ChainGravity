import type { Regime } from "@/lib/types";

/** What the strip needs to know about one token. */
export interface StripInput {
  id: string;
  regime: Regime;
  share: number;
  marketCapUsd: number | null;
}

export interface StripNode extends StripInput {
  x: number;
  y: number;
  r: number;
  /** In the "0 / under 0.1%" edge band rather than on the log axis. */
  edge: boolean;
}

export interface StripLayout {
  nodes: StripNode[];
  width: number;
  height: number;
  compact: boolean;
  axisLeft: number;
  axisRight: number;
  axisY: number;
  bandLeft: number;
  bandRight: number;
  /** Scale applied to circle radii so the strip stays under its height cap. */
  radiusScale: number;
}

export const EDGE_SHARE = 0.001; // 0.1%
const LOG_MIN = Math.log10(EDGE_SHARE);

export const STRIP_MAX_HEIGHT = { wide: 440, compact: 560 } as const;
export const TOP_PAD = 34; // room for the ghost line label
export const BOTTOM_PAD = 44; // room for tick labels

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function isEdge(share: number): boolean {
  return share < EDGE_SHARE;
}

export function shareToX(share: number, axisLeft: number, axisRight: number): number {
  const clamped = Math.min(1, Math.max(EDGE_SHARE, share));
  const t = (Math.log10(clamped) - LOG_MIN) / (0 - LOG_MIN);
  return round2(axisLeft + t * (axisRight - axisLeft));
}

function radiusFor(mcap: number | null, compact: boolean, scale: number): number {
  const minR = compact ? 5 : 6.5;
  const maxR = compact ? 12.5 : 19;
  let r: number;
  if (mcap === null || !Number.isFinite(mcap) || mcap <= 0) {
    r = compact ? 6.5 : 8.5;
  } else {
    const t = Math.min(1, Math.max(0, (Math.log10(Math.max(1_000_000, mcap)) - 6) / 5));
    r = minR + t * (maxR - minR);
  }
  return round2(Math.max(3.2, r * scale));
}

interface Seed extends StripInput {
  r: number;
  edge: boolean;
}

function bySize(a: Seed, b: Seed): number {
  const mA = a.marketCapUsd ?? 0;
  const mB = b.marketCapUsd ?? 0;
  if (mB !== mA) return mB - mA;
  return a.id.localeCompare(b.id);
}

function overlaps(
  placed: { x: number; y: number; r: number }[],
  x: number,
  y: number,
  r: number,
  gap: number
): boolean {
  for (const o of placed) {
    const min = r + o.r + gap;
    const dx = x - o.x;
    if (Math.abs(dx) >= min) continue;
    const dy = y - o.y;
    if (dx * dx + dy * dy < min * min) return true;
  }
  return false;
}

/** Log-axis beeswarm: x is fixed by the share, y is nudged off the midline until clear. */
function packMain(seeds: Seed[], axisLeft: number, axisRight: number, gap: number) {
  const placed: { id: string; x: number; y: number; r: number }[] = [];
  const ordered = seeds
    .map((s) => ({ s, x: shareToX(s.share, axisLeft, axisRight) }))
    .sort((a, b) => a.x - b.x || bySize(a.s, b.s));
  for (const { s, x } of ordered) {
    let y = 0;
    if (overlaps(placed, x, 0, s.r, gap)) {
      for (let off = 2; off < 900; off += 2) {
        if (!overlaps(placed, x, -off, s.r, gap)) {
          y = -off;
          break;
        }
        if (!overlaps(placed, x, off, s.r, gap)) {
          y = off;
          break;
        }
      }
    }
    placed.push({ id: s.id, x, y, r: s.r });
  }
  return placed;
}

/**
 * Edge-band packer: fills rows outward from the band's midline, so the cluster grows as a
 * compact blob (wide before it is tall) rather than a single tall column.
 */
function packEdge(seeds: Seed[], left: number, right: number, gap: number) {
  const placed: { id: string; x: number; y: number; r: number }[] = [];
  const centerX = (left + right) / 2;
  for (const s of [...seeds].sort(bySize)) {
    const minX = left + s.r;
    const maxX = right - s.r;
    let spot: { x: number; y: number } | null = null;
    for (let off = 0; off < 900 && !spot; off += 2) {
      const ys = off === 0 ? [0] : [-off, off];
      for (const y of ys) {
        // Scan x outward from the centre of the band.
        for (let dx = 0; dx <= (maxX - minX) / 2 + 1 && !spot; dx += 2) {
          for (const x of dx === 0 ? [centerX] : [centerX - dx, centerX + dx]) {
            if (x < minX || x > maxX) continue;
            if (!overlaps(placed, x, y, s.r, gap)) {
              spot = { x, y };
              break;
            }
          }
        }
        if (spot) break;
      }
    }
    const at = spot ?? { x: centerX, y: 0 };
    placed.push({ id: s.id, x: round2(at.x), y: at.y, r: s.r });
  }
  return placed;
}

function extent(items: { y: number; r: number }[]): { top: number; bottom: number } {
  let top = 0;
  let bottom = 0;
  for (const i of items) {
    top = Math.min(top, i.y - i.r);
    bottom = Math.max(bottom, i.y + i.r);
  }
  return { top, bottom };
}

/**
 * Deterministic strip layout. Circles shrink in steps until the strip fits the height cap,
 * so the height is driven by the main swarm, never by how many tokens sit at the edge.
 */
export function layoutStrip(inputs: StripInput[], width: number): StripLayout {
  const compact = width < 560;
  const padLeft = compact ? 10 : 24;
  const padRight = compact ? 18 : 30;
  const bandWidth = compact ? 88 : 190;
  const bandLeft = padLeft;
  const bandRight = padLeft + bandWidth;
  const axisLeft = bandRight + (compact ? 18 : 34);
  const axisRight = Math.max(axisLeft + 140, width - padRight);
  const gap = compact ? 2 : 2.5;
  const cap = compact ? STRIP_MAX_HEIGHT.compact : STRIP_MAX_HEIGHT.wide;

  let scale = 1;
  for (let attempt = 0; attempt < 14; attempt++) {
    const seeds: Seed[] = inputs.map((i) => ({
      ...i,
      r: radiusFor(i.marketCapUsd, compact, scale),
      edge: isEdge(i.share),
    }));
    const main = packMain(
      seeds.filter((s) => !s.edge),
      axisLeft,
      axisRight,
      gap
    );
    const edge = packEdge(
      seeds.filter((s) => s.edge),
      bandLeft,
      bandRight,
      gap
    );
    const mainExt = extent(main);
    const edgeExt = extent(edge);
    const top = Math.min(mainExt.top, edgeExt.top, -24);
    const bottom = Math.max(mainExt.bottom, edgeExt.bottom, 24);
    const centerY = TOP_PAD + 10 - top;
    const axisY = centerY + bottom + 14;
    const height = Math.ceil(axisY + BOTTOM_PAD);

    if (height <= cap || scale <= 0.45 || attempt === 13) {
      const byId = new Map(seeds.map((s) => [s.id, s]));
      const nodes: StripNode[] = [...main, ...edge].map((p) => {
        const seed = byId.get(p.id) as Seed;
        return {
          id: seed.id,
          regime: seed.regime,
          share: seed.share,
          marketCapUsd: seed.marketCapUsd,
          edge: seed.edge,
          r: p.r,
          x: round2(p.x),
          y: round2(centerY + p.y),
        };
      });
      return {
        nodes,
        width,
        height,
        compact,
        axisLeft,
        axisRight,
        axisY: round2(axisY),
        bandLeft,
        bandRight,
        radiusScale: scale,
      };
    }
    scale = round2(scale * 0.9);
  }
  // Unreachable: the loop always returns on its last attempt.
  throw new Error("layoutStrip did not converge");
}
