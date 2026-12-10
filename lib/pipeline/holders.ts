import type { HolderStats, Point } from "../types";

const DAY_MS = 86_400_000;
const DOWNSAMPLE_INTERVAL_MS = 7 * DAY_MS;

export function parseHolderPoints(
  raw: ReadonlyArray<readonly [unknown, unknown]> | undefined | null,
): Point[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];

  const parsed: Array<{ ts: string; ms: number; value: number }> = [];
  for (const row of raw) {
    if (!Array.isArray(row) || row.length < 2) continue;
    const ts = typeof row[0] === "string" ? row[0].trim() : "";
    const ms = Date.parse(ts);
    const value = Number(row[1]);
    if (!ts || !Number.isFinite(ms) || !Number.isFinite(value)) continue;
    parsed.push({ ts, ms, value });
  }

  if (parsed.length === 0) return [];

  parsed.sort((a, b) => a.ms - b.ms);

  // Deduplicate identical timestamps, keeping the last value for each timestamp
  const deduped: Point[] = [];
  let prevMs: number | null = null;
  for (const item of parsed) {
    if (prevMs !== null && item.ms === prevMs) {
      deduped[deduped.length - 1] = [item.ts, item.value];
    } else {
      deduped.push([item.ts, item.value]);
      prevMs = item.ms;
    }
  }

  return deduped;
}

export function downsampleWeekly(points: readonly Point[]): Point[] {
  if (points.length <= 1) return points.map((p) => [p[0], p[1]]);

  const keptReversed: Point[] = [];
  const last = points[points.length - 1];
  keptReversed.push([last[0], last[1]]);
  let lastKeptMs = Date.parse(last[0]);

  for (let i = points.length - 2; i >= 0; i--) {
    const ms = Date.parse(points[i][0]);
    if (lastKeptMs - ms >= DOWNSAMPLE_INTERVAL_MS) {
      keptReversed.push([points[i][0], points[i][1]]);
      lastKeptMs = ms;
    }
  }

  keptReversed.reverse();
  return keptReversed;
}

function valueAtOrBefore(points: readonly Point[], targetMs: number): number | null {
  let found: number | null = null;
  for (const [ts, val] of points) {
    const ms = Date.parse(ts);
    if (ms <= targetMs) {
      found = val;
    } else {
      break;
    }
  }
  return found;
}

export function buildHolderStats(
  raw: ReadonlyArray<readonly [unknown, unknown]> | undefined | null,
): HolderStats | null {
  const points = parseHolderPoints(raw);
  if (points.length === 0) return null;

  const firstAt = points[0][0];
  const latestPoint = points[points.length - 1];
  const latestAt = latestPoint[0];
  const latest = latestPoint[1];
  const latestMs = Date.parse(latestAt);

  const d30 = valueAtOrBefore(points, latestMs - 30 * DAY_MS);
  const d90 = valueAtOrBefore(points, latestMs - 90 * DAY_MS);
  const series = downsampleWeekly(points);

  return {
    latest,
    latestAt,
    d30,
    d90,
    firstAt,
    series,
  };
}
