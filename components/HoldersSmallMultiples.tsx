import type { ChainSide } from "@/lib/types";
import { formatAxisDate, formatCount, formatSignedPct, plain } from "@/lib/format";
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

function findD90Point(chain: ChainSide, points: SeriesPoint[]): SeriesPoint | null {
  if (!chain.holders || chain.holders.d90 === null || !chain.holders.latestAt) {
    return null;
  }
  const targetTime = new Date(chain.holders.latestAt).getTime() - 90 * 86400_000;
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
  const candidates = [
    solana,
    ...others.filter((c) => c.holders && c.holders.series.length > 0).slice(0, 3),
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

  const svgW = 420;
  const svgH = 154;
  const padL = 52;
  const padR = 14;
  const padT = 16;
  const padB = 26;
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
        {panels.map(({ chain, points }) => {
          const values = points.map((p) => p.value);
          const minVal = Math.min(...values);
          const maxVal = Math.max(...values);
          const ySpan = maxVal - minVal;
          const yMin = Math.max(0, ySpan === 0 ? minVal * 0.8 : minVal - ySpan * 0.12);
          const yMax = ySpan === 0 ? Math.max(1, maxVal * 1.2) : maxVal + ySpan * 0.12;
          const yRange = Math.max(1, yMax - yMin);

          const toX = (t: number) =>
            padL + ((t - globalMinTime) / timeSpan) * plotW;
          const toY = (v: number) =>
            padT + plotH - ((v - yMin) / yRange) * plotH;

          const pathD = points
            .map(
              (pt, idx) =>
                `${idx === 0 ? "M" : "L"}${toX(pt.time).toFixed(1)},${toY(
                  pt.value
                ).toFixed(1)}`
            )
            .join(" ");

          const d90Pt = findD90Point(chain, points);
          const latest = chain.holders?.latest ?? points[points.length - 1].value;
          const growth90d =
            chain.holders &&
            chain.holders.latest !== null &&
            chain.holders.d90 !== null &&
            chain.holders.d90 > 0
              ? chain.holders.latest / chain.holders.d90 - 1
              : null;

          const strokeColor = chain.isSolana ? "var(--solana)" : "var(--other)";

          return (
            <div key={chain.network} className={styles.panel}>
              <div className={styles.panelHead}>
                <span
                  className={
                    chain.isSolana ? styles.chainNameSolana : styles.chainName
                  }
                >
                  {chain.networkName}
                </span>
                <span className={`${styles.panelStats} tabular`}>
                  <strong>{formatCount(latest)}</strong>
                  {growth90d !== null && (
                    <span
                      className={
                        growth90d <= -0.1
                          ? styles.dropText
                          : styles.changeText
                      }
                    >
                      {formatSignedPct(growth90d)} 90d
                    </span>
                  )}
                </span>
              </div>

              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                role="img"
                aria-label={`${chain.networkName} holders over time: latest ${formatCount(
                  latest
                )}${
                  growth90d !== null
                    ? `, 90-day change ${formatSignedPct(growth90d)}`
                    : ""
                }`}
                className={styles.svg}
              >
                {/* Y-axis horizontal hairlines & labels */}
                {[yMax, (yMax + yMin) / 2, yMin].map((val, idx) => {
                  const y = toY(val);
                  return (
                    <g key={idx}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={padL + plotW}
                        y2={y}
                        stroke="var(--rule)"
                        strokeWidth="1"
                      />
                      <text
                        x={padL - 8}
                        y={y + 4}
                        textAnchor="end"
                        className={styles.axisText}
                      >
                        {formatCount(val)}
                      </text>
                    </g>
                  );
                })}

                {/* Shared X-axis start and end dates */}
                <text
                  x={padL}
                  y={svgH - 6}
                  textAnchor="start"
                  className={styles.axisText}
                >
                  {formatAxisDate(globalMinIso)}
                </text>
                <text
                  x={padL + plotW}
                  y={svgH - 6}
                  textAnchor="end"
                  className={styles.axisText}
                >
                  {formatAxisDate(globalMaxIso)}
                </text>

                {/* d90 reference mark */}
                {d90Pt && (
                  <g>
                    <line
                      x1={toX(d90Pt.time)}
                      y1={padT}
                      x2={toX(d90Pt.time)}
                      y2={padT + plotH}
                      stroke="var(--muted)"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={Math.min(
                        padL + plotW - 32,
                        Math.max(padL + 22, toX(d90Pt.time))
                      )}
                      y={padT - 4}
                      textAnchor="middle"
                      className={styles.d90Label}
                    >
                      90d ago
                    </text>
                  </g>
                )}

                {/* Series path */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                {/* d90 hollow dot */}
                {d90Pt && (
                  <circle
                    cx={toX(d90Pt.time)}
                    cy={toY(d90Pt.value)}
                    r="4"
                    fill="var(--paper)"
                    stroke={strokeColor}
                    strokeWidth="2"
                  />
                )}

                {/* Latest dot */}
                <circle
                  cx={toX(points[points.length - 1].time)}
                  cy={toY(points[points.length - 1].value)}
                  r="3.5"
                  fill={strokeColor}
                />
              </svg>
            </div>
          );
        })}
      </div>

      <figcaption className={styles.caption}>
        90-day holder change: {captionParts.join("; ")}. Each panel uses its own
        vertical scale of absolute holders on a shared time axis.
      </figcaption>
    </figure>
  );
}
