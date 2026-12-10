import { useId } from "react";
import type { ChainSide } from "@/lib/types";
import {
  formatAxisDate,
  formatCount,
  formatSignedPct,
  plain,
} from "@/lib/format";
import styles from "./HoldersSmallMultiples.module.css";

interface HoldersSmallMultiplesProps {
  solana: ChainSide;
  others: ChainSide[];
}

interface SeriesPoint {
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
function splitSeriesSegments(points: SeriesPoint[]): SplitSeries {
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

function parseSeries(chain: ChainSide): SeriesPoint[] {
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

function findD90Point(
  chain: ChainSide,
  points: SeriesPoint[]
): SeriesPoint | null {
  if (!chain.holders || chain.holders.d90 === null || !chain.holders.latestAt) {
    return null;
  }
  const targetTime =
    new Date(chain.holders.latestAt).getTime() - 90 * 86400_000;
  let candidate: SeriesPoint | null = null;
  for (const pt of points) {
    if (pt.time <= targetTime + 3.5 * 86400_000) {
      candidate = pt;
    }
  }
  return candidate;
}

export function HoldersSmallMultiples({
  solana,
  others,
}: HoldersSmallMultiplesProps) {
  const baseId = useId();

  const candidates = [
    solana,
    ...others
      .filter((c) => c.holders && c.holders.series.length > 0)
      .slice(0, 3),
  ];

  const panels = candidates
    .map((chain) => ({
      chain,
      points: parseSeries(chain),
    }))
    .filter((p) => p.points.length >= 2);

  if (panels.length === 0) {
    const gapNotes = [solana, ...others]
      .filter((c) => c.gaps.length > 0)
      .slice(0, 4)
      .map((c) => `${c.networkName}: ${c.gaps.map(plain).join(", ")}`);

    return (
      <div className={styles.empty}>
        <p>No holder time-series history was available in this snapshot.</p>
        {gapNotes.length > 0 && (
          <p className={styles.emptyGaps}>{gapNotes.join(" / ")}</p>
        )}
      </div>
    );
  }

  let globalMinTime = Infinity;
  let globalMaxTime = -Infinity;
  let globalMinIso = "";
  let globalMaxIso = "";

  for (const panel of panels) {
    const first = panel.points[0];
    const last = panel.points[panel.points.length - 1];
    if (first.time < globalMinTime) {
      globalMinTime = first.time;
      globalMinIso = first.iso;
    }
    if (last.time > globalMaxTime) {
      globalMaxTime = last.time;
      globalMaxIso = last.iso;
    }
  }
  const timeSpan = Math.max(1, globalMaxTime - globalMinTime);

  const svgW = 380;
  const svgH = 148;
  const padL = 50;
  const padR = 12;
  const padT = 18;
  const padB = 24;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const captionParts = panels.map(({ chain }) => {
    const h = chain.holders;
    if (h && h.latest !== null && h.d90 !== null && h.d90 > 0) {
      const change = h.latest / h.d90 - 1;
      return `${chain.networkName} ${formatSignedPct(change)} (to ${formatCount(
        h.latest
      )})`;
    }
    if (h && h.latest !== null) {
      return `${chain.networkName} at ${formatCount(
        h.latest
      )} (less than 90 days of history)`;
    }
    return `${chain.networkName} unavailable`;
  });

  return (
    <figure className={styles.figure}>
      <div className={styles.grid}>
        {panels.map(({ chain, points }, panelIdx) => {
          const { segments, validPoints, hasGaps } = splitSeriesSegments(points);
          const values = validPoints.map((p) => p.value);
          const minVal = Math.min(...values);
          const maxVal = Math.max(...values);
          const ySpan = maxVal - minVal;
          const yMin = Math.max(
            0,
            ySpan === 0 ? minVal * 0.8 : minVal - ySpan * 0.12
          );
          const yMax =
            ySpan === 0 ? Math.max(1, maxVal * 1.2) : maxVal + ySpan * 0.12;
          const yRange = Math.max(1, yMax - yMin);

          const toX = (t: number) =>
            padL + ((t - globalMinTime) / timeSpan) * plotW;
          const toY = (v: number) =>
            padT + plotH - ((v - yMin) / yRange) * plotH;

          const bottomY = (padT + plotH).toFixed(1);

          const d90Pt = findD90Point(chain, validPoints);
          const lastValidPt = validPoints[validPoints.length - 1];
          const latest =
            chain.holders?.latest ?? points[points.length - 1].value;
          const growth90d =
            chain.holders &&
            chain.holders.latest !== null &&
            chain.holders.d90 !== null &&
            chain.holders.d90 > 0
              ? chain.holders.latest / chain.holders.d90 - 1
              : null;

          const strokeHex = chain.isSolana ? "#14f195" : "#60a5fa";
          const gradId = `${baseId}-h-${panelIdx}`;

          return (
            <div
              key={chain.network}
              className={`${styles.card} ${
                chain.isSolana ? styles.cardSolana : ""
              }`}
            >
              <div className={styles.panelHead}>
                <div className={styles.chainTitle}>
                  <span
                    className={styles.chainDot}
                    style={{ background: strokeHex }}
                    aria-hidden="true"
                  />
                  <span
                    className={
                      chain.isSolana ? styles.chainNameSolana : styles.chainName
                    }
                  >
                    {chain.networkName}
                  </span>
                </div>
                <div className={`${styles.panelStats} tabular`}>
                  <strong className={styles.latestCount}>
                    {formatCount(latest)}
                  </strong>
                  {growth90d !== null && (
                    <span
                      className={`${styles.changeBadge} ${
                        growth90d > 0.0005
                          ? styles.badgePos
                          : growth90d < -0.0005
                          ? styles.badgeNeg
                          : styles.badgeFlat
                      }`}
                    >
                      {formatSignedPct(growth90d)} 90d
                    </span>
                  )}
                </div>
              </div>

              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                role="img"
                aria-label={`${
                  chain.networkName
                } holders over time: latest ${formatCount(latest)}${
                  growth90d !== null
                    ? `, 90-day change ${formatSignedPct(growth90d)}`
                    : ""
                }`}
                className={styles.svg}
              >
                <defs>
                  <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={strokeHex} stopOpacity="0.22" />
                    <stop
                      offset="100%"
                      stopColor={strokeHex}
                      stopOpacity="0.01"
                    />
                  </linearGradient>
                </defs>

                {[yMax, (yMax + yMin) / 2, yMin].map((val, idx) => {
                  const y = toY(val);
                  return (
                    <g key={idx}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={padL + plotW}
                        y2={y}
                        stroke="#252c3e"
                        strokeWidth="1"
                      />
                      <text
                        x={padL - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        className={styles.axisText}
                      >
                        {formatCount(val)}
                      </text>
                    </g>
                  );
                })}

                <text
                  x={padL}
                  y={svgH - 5}
                  textAnchor="start"
                  className={styles.axisText}
                >
                  {formatAxisDate(globalMinIso)}
                </text>
                <text
                  x={padL + plotW}
                  y={svgH - 5}
                  textAnchor="end"
                  className={styles.axisText}
                >
                  {formatAxisDate(globalMaxIso)}
                </text>

                {d90Pt && (
                  <g>
                    <line
                      x1={toX(d90Pt.time)}
                      y1={padT}
                      x2={toX(d90Pt.time)}
                      y2={padT + plotH}
                      stroke="#768096"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={Math.min(
                        padL + plotW - 28,
                        Math.max(padL + 22, toX(d90Pt.time))
                      )}
                      y={padT - 5}
                      textAnchor="middle"
                      className={styles.d90Label}
                    >
                      90d ago
                    </text>
                  </g>
                )}

                {segments.map((seg, segIdx) => {
                  if (seg.length === 1) {
                    const pt = seg[0];
                    return (
                      <circle
                        key={segIdx}
                        cx={toX(pt.time)}
                        cy={toY(pt.value)}
                        r="2.2"
                        fill={strokeHex}
                      />
                    );
                  }
                  const lineD = seg
                    .map(
                      (pt, idx) =>
                        `${idx === 0 ? "M" : "L"}${toX(pt.time).toFixed(
                          1
                        )},${toY(pt.value).toFixed(1)}`
                    )
                    .join(" ");
                  const areaD = `${lineD} L${toX(
                    seg[seg.length - 1].time
                  ).toFixed(1)},${bottomY} L${toX(seg[0].time).toFixed(
                    1
                  )},${bottomY} Z`;
                  return (
                    <g key={segIdx}>
                      <path d={areaD} fill={`url(#${gradId})`} />
                      <path
                        d={lineD}
                        fill="none"
                        stroke={strokeHex}
                        strokeWidth="2"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}

                {d90Pt && (
                  <circle
                    cx={toX(d90Pt.time)}
                    cy={toY(d90Pt.value)}
                    r="3.5"
                    fill="#181c26"
                    stroke={strokeHex}
                    strokeWidth="1.8"
                  />
                )}

                <circle
                  cx={toX(lastValidPt.time)}
                  cy={toY(lastValidPt.value)}
                  r="3.5"
                  fill={strokeHex}
                  stroke="#181c26"
                  strokeWidth="1.2"
                />
              </svg>
              {hasGaps && (
                <p className={styles.gapHint}>
                  Gaps: the source returned near-zero readings that look like errors, so they are not drawn.
                </p>
              )}
            </div>
          );
        })}
      </div>

      <figcaption className={styles.caption}>
        90-day holder change: {captionParts.join("; ")}. Each chart uses its own
        vertical scale on a shared time axis.
      </figcaption>
    </figure>
  );
}
