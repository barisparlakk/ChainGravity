import type { ChainSide } from "./types";

export interface SeriesPoint {
  time: number;
  iso: string;
  value: number;
}

interface SplitSeries {
  segments: SeriesPoint[][];
  validPoints: SeriesPoint[];
  hasGaps: boolean;
}

/**
 * Splits a holder series into contiguous plotted segments, omitting interior
 * missing-reading glitches:
 * - Any run of 0s strictly between > 0 readings.
 * - Any run of <= 10 readings strictly between >= 100 readings where each point
 *   drops to <= 5% of the lower surrounding reading (upstream Polygon 8/9 and
 *   Ethereum 1 missing-reading artifacts).
 * Leading zeros and series ending at 0 are never touched.
 */
export function splitSeriesSegments(points: SeriesPoint[]): SplitSeries {
  const isGap = new Array<boolean>(points.length).fill(false);

  let i = 0;
  while (i < points.length) {
    if (points[i].value === 0) {
      let j = i;
      while (j < points.length && points[j].value === 0) j++;
      if (
        i > 0 &&
        j < points.length &&
        points[i - 1].value > 0 &&
        points[j].value > 0
      ) {
        for (let k = i; k < j; k++) isGap[k] = true;
      }
      i = j;
    } else {
      i++;
    }
  }

  i = 0;
  while (i < points.length) {
    if (points[i].value <= 10) {
      let j = i;
      while (j < points.length && points[j].value <= 10) j++;
      if (i > 0 && j < points.length) {
        const minNeighbor = Math.min(points[i - 1].value, points[j].value);
        if (minNeighbor >= 100) {
          for (let k = i; k < j; k++) {
            if (
              points[k].value === 0 ||
              points[k].value <= minNeighbor * 0.05
            ) {
              isGap[k] = true;
            }
          }
        }
      }
      i = j;
    } else {
      i++;
    }
  }

  const segments: SeriesPoint[][] = [];
  const validPoints: SeriesPoint[] = [];
  let current: SeriesPoint[] = [];
  let hasGaps = false;

  for (let idx = 0; idx < points.length; idx++) {
    if (isGap[idx]) {
      hasGaps = true;
      if (current.length > 0) {
        segments.push(current);
        current = [];
      }
    } else {
      current.push(points[idx]);
      validPoints.push(points[idx]);
    }
  }
  if (current.length > 0) {
    segments.push(current);
  }

  return { segments, validPoints, hasGaps };
}

export function parseSeries(chain: ChainSide): SeriesPoint[] {
  if (!chain.holders || chain.holders.series.length === 0) return [];
  return chain.holders.series
    .map(([iso, value]) => ({
      time: new Date(iso).getTime(),
      iso,
      value,
    }))
    .filter((p) => Number.isFinite(p.time) && Number.isFinite(p.value))
    .sort((a, b) => a.time - b.time);
}
