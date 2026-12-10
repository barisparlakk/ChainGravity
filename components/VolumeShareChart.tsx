import { useId } from "react";
import type { ChainSide } from "@/lib/types";
import { formatAxisDate, formatShare, plain } from "@/lib/format";
import styles from "./VolumeShareChart.module.css";

interface VolumeShareChartProps {
  solana: ChainSide;
  others: ChainSide[];
  solVolumeShare30d: number | null;
  solVolumeSharePrev30d: number | null;
}

interface DayShare {
  day: string;
  iso: string;
  share: number;
}

function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

function formatPointsDelta(delta: number): string {
  const pts = delta * 100;
  const sign = pts > 0 ? "+" : "";
  return `${sign}${pts.toFixed(1)} pp`;
}

export function VolumeShareChart({
  solana,
  others,
  solVolumeShare30d,
  solVolumeSharePrev30d,
}: VolumeShareChartProps) {
  const gradId = useId();
  const chainsWithVolume = [solana, ...others].filter(
    (c) => c.dailyVolume && c.dailyVolume.length > 0
  );

  const solSeries = solana.dailyVolume ?? [];
  const totalsByDay = new Map<string, number>();
  const solByDay = new Map<string, { iso: string; value: number }>();

  for (const chain of chainsWithVolume) {
    for (const [iso, val] of chain.dailyVolume ?? []) {
      if (!Number.isFinite(val) || val < 0) continue;
      const key = dayKey(iso);
      totalsByDay.set(key, (totalsByDay.get(key) ?? 0) + val);
      if (chain.isSolana) {
        solByDay.set(key, { iso, value: val });
      }
    }
  }

  const points: DayShare[] = [];
  if (solSeries.length > 0) {
    const sortedDays = Array.from(solByDay.keys()).sort();
    for (const day of sortedDays) {
      const solEntry = solByDay.get(day);
      const total = totalsByDay.get(day) ?? 0;
      if (!solEntry || total <= 0) continue;
      points.push({
        day,
        iso: solEntry.iso,
        share: Math.min(1, Math.max(0, solEntry.value / total)),
      });
    }
  }

  if (points.length < 2) {
    const reasons = [solana, ...others]
      .filter((c) => c.gaps.length > 0)
      .slice(0, 3)
      .map((c) => `${c.networkName}: ${c.gaps.map(plain).join(", ")}`);

    return (
      <div className={styles.empty}>
        <p>
          Daily volume share cannot be plotted because Solana or comparison
          chains lack daily top-pool OHLCV history.
        </p>
        {reasons.length > 0 && (
          <p className={styles.emptyDetail}>{reasons.join(" / ")}</p>
        )}
      </div>
    );
  }

  const maxShare = Math.max(...points.map((p) => p.share));
  let yMax = 1;
  let yTicks: number[] = [0, 0.25, 0.5, 0.75, 1];
  if (maxShare <= 0.08) {
    yMax = 0.1;
    yTicks = [0, 0.025, 0.05, 0.075, 0.1];
  } else if (maxShare <= 0.22) {
    yMax = 0.25;
    yTicks = [0, 0.05, 0.1, 0.15, 0.2, 0.25];
  } else if (maxShare <= 0.45) {
    yMax = 0.5;
    yTicks = [0, 0.1, 0.2, 0.3, 0.4, 0.5];
  }

  const svgW = 760;
  const svgH = 224;
  const padL = 46;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const toX = (idx: number) =>
    padL + (idx / Math.max(1, points.length - 1)) * plotW;
  const toY = (share: number) => padT + plotH - (share / yMax) * plotH;

  const linePath = points
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"}${toX(idx).toFixed(1)},${toY(pt.share).toFixed(
          1
        )}`
    )
    .join(" ");

  const baselineY = toY(0).toFixed(1);
  const areaPath = `${linePath} L${toX(points.length - 1).toFixed(
    1
  )},${baselineY} L${toX(0).toFixed(1)},${baselineY} Z`;

  const first = points[0];
  const mid = points[Math.floor(points.length / 2)];
  const last = points[points.length - 1];

  const avgShare =
    points.reduce((sum, pt) => sum + pt.share, 0) / points.length;

  const delta30d =
    solVolumeShare30d !== null && solVolumeSharePrev30d !== null
      ? solVolumeShare30d - solVolumeSharePrev30d
      : null;

  const showGhostCutoff = yMax <= 0.5;
  const cutoffY = toY(0.02);

  return (
    <figure className={styles.figure}>
      <div className={styles.summaryRow}>
        {solVolumeShare30d !== null && (
          <div className={styles.statPill}>
            <span className={styles.statLabel}>Last 30d</span>
            <strong className={`${styles.statValue} tabular`}>
              {formatShare(solVolumeShare30d)}
            </strong>
          </div>
        )}
        {solVolumeSharePrev30d !== null && (
          <div className={styles.statPill}>
            <span className={styles.statLabel}>Prior 30d</span>
            <strong className={`${styles.statValue} tabular`}>
              {formatShare(solVolumeSharePrev30d)}
            </strong>
          </div>
        )}
        {delta30d !== null && (
          <div
            className={`${styles.deltaPill} ${
              delta30d > 0.0005
                ? styles.deltaPositive
                : delta30d < -0.0005
                ? styles.deltaNegative
                : styles.deltaFlat
            } tabular`}
          >
            {formatPointsDelta(delta30d)} vs prior 30d
          </div>
        )}
        <div className={styles.statPill}>
          <span className={styles.statLabel}>{points.length}d avg</span>
          <strong className={`${styles.statValue} tabular`}>
            {formatShare(avgShare)}
          </strong>
        </div>
      </div>

      <div className={styles.chartFrame}>
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          role="img"
          aria-label={`Daily Solana share of top-pool volume from ${formatAxisDate(
            first.iso
          )} to ${formatAxisDate(last.iso)}, averaging ${formatShare(
            avgShare
          )} and ending at ${formatShare(last.share)}.`}
          className={styles.svg}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14f195" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#14f195" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => {
            const y = toY(tick);
            const pct = tick * 100;
            const label = Number.isInteger(pct)
              ? `${pct}%`
              : `${pct.toFixed(1)}%`;
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={padL + plotW}
                  y2={y}
                  stroke="#1f2433"
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  className={styles.axisText}
                >
                  {label}
                </text>
              </g>
            );
          })}

          {showGhostCutoff && (
            <g>
              <line
                x1={padL}
                y1={cutoffY}
                x2={padL + plotW}
                y2={cutoffY}
                stroke="#768096"
                strokeWidth="1.25"
                strokeDasharray="4 4"
                opacity="0.85"
              />
              <text
                x={padL + plotW - 4}
                y={Math.max(padT + 10, cutoffY - 5)}
                textAnchor="end"
                className={styles.cutoffText}
              >
                2%
              </text>
            </g>
          )}

          {/* X-axis dates */}
          <text
            x={padL}
            y={svgH - 8}
            textAnchor="start"
            className={styles.axisText}
          >
            {formatAxisDate(first.iso)}
          </text>
          <text
            x={padL + plotW / 2}
            y={svgH - 8}
            textAnchor="middle"
            className={styles.axisText}
          >
            {formatAxisDate(mid.iso)}
          </text>
          <text
            x={padL + plotW}
            y={svgH - 8}
            textAnchor="end"
            className={styles.axisText}
          >
            {formatAxisDate(last.iso)}
          </text>

          <path d={areaPath} fill={`url(#${gradId})`} />

          <path
            d={linePath}
            fill="none"
            stroke="#14f195"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          <circle
            cx={toX(points.length - 1)}
            cy={toY(last.share)}
            r="4"
            fill="#14f195"
            stroke="#12151c"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      <figcaption className={styles.caption}>
        Daily Solana share of summed top-pool trading volume across{" "}
        {chainsWithVolume.length} chains with OHLCV history (
        {chainsWithVolume.map((c) => c.networkName).join(", ")}). Derived from
        each chain&apos;s top-pool volume only.
      </figcaption>
    </figure>
  );
}
