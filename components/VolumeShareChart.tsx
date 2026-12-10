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

export function VolumeShareChart({
  solana,
  others,
  solVolumeShare30d,
  solVolumeSharePrev30d,
}: VolumeShareChartProps) {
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

  const svgW = 860;
  const svgH = 220;
  const padL = 48;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const toX = (idx: number) =>
    padL + (idx / Math.max(1, points.length - 1)) * plotW;
  const toY = (share: number) => padT + plotH - share * plotH;

  const pathD = points
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"}${toX(idx).toFixed(1)},${toY(pt.share).toFixed(
          1
        )}`
    )
    .join(" ");

  const first = points[0];
  const mid = points[Math.floor(points.length / 2)];
  const last = points[points.length - 1];

  const avgShare =
    points.reduce((sum, pt) => sum + pt.share, 0) / points.length;

  return (
    <figure className={styles.figure}>
      <div className={styles.summaryRow}>
        {solVolumeShare30d !== null && (
          <span className={`${styles.stat} tabular`}>
            Last 30d share: <strong>{formatShare(solVolumeShare30d)}</strong>
          </span>
        )}
        {solVolumeSharePrev30d !== null && (
          <span className={`${styles.stat} tabular`}>
            Prior 30d: <strong>{formatShare(solVolumeSharePrev30d)}</strong>
          </span>
        )}
        <span className={`${styles.stat} tabular`}>
          {points.length}-day average: <strong>{formatShare(avgShare)}</strong>
        </span>
      </div>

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
        {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
          const y = toY(tick);
          return (
            <g key={tick}>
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
                {Math.round(tick * 100)}%
              </text>
            </g>
          );
        })}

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

        <path
          d={pathD}
          fill="none"
          stroke="var(--solana)"
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        <circle
          cx={toX(points.length - 1)}
          cy={toY(last.share)}
          r="4"
          fill="var(--solana)"
        />
      </svg>

      <figcaption className={styles.caption}>
        Daily Solana share of summed top-pool trading volume across{" "}
        {chainsWithVolume.length} chains with OHLCV history (
        {chainsWithVolume.map((c) => c.networkName).join(", ")}). Derived from
        each chain&apos;s top-pool volume only.
      </figcaption>
    </figure>
  );
}
