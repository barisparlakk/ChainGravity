import type { ChainSide } from "@/lib/types";
import { formatShare, formatThresholdPct } from "@/lib/format";
import { LineChart, type ChartPoint } from "./LineChart";
import styles from "./Charts.module.css";

interface VolumeShareChartProps {
  solana: ChainSide;
  others: ChainSide[];
  last30d: number | null;
  previous30d: number | null;
  ghostMaxShare: number;
}

const SCALES = [
  { max: 0.05, ticks: [0, 0.025, 0.05] },
  { max: 0.1, ticks: [0, 0.05, 0.1] },
  { max: 0.25, ticks: [0, 0.1, 0.2] },
  { max: 0.5, ticks: [0, 0.25, 0.5] },
  { max: 1, ticks: [0, 0.5, 1] },
];

function dailyShare(solana: ChainSide, others: ChainSide[]): ChartPoint[] {
  const totals = new Map<string, number>();
  const solanaByDay = new Map<string, number>();
  for (const chain of [solana, ...others]) {
    for (const [iso, value] of chain.dailyVolume ?? []) {
      if (!Number.isFinite(value) || value < 0) continue;
      const day = iso.slice(0, 10);
      totals.set(day, (totals.get(day) ?? 0) + value);
      if (chain.isSolana) solanaByDay.set(day, value);
    }
  }
  return [...solanaByDay.keys()].sort().flatMap((day) => {
    const total = totals.get(day) ?? 0;
    if (total <= 0) return [];
    return [{ t: Date.parse(`${day}T00:00:00Z`), v: Math.min(1, (solanaByDay.get(day) ?? 0) / total) }];
  });
}

export function VolumeShareChart({ solana, others, last30d, previous30d, ghostMaxShare }: VolumeShareChartProps) {
  const points = dailyShare(solana, others);
  const chains = [solana, ...others].filter((c) => c.dailyVolume?.length);

  if (points.length < 2) {
    return (
      <p className={styles.empty}>
        There is not enough daily trading history on Solana to draw this chart.
      </p>
    );
  }

  // Short histories make the 30-day figures misleading, so say how much is really covered.
  const days = Math.round((points[points.length - 1].t - points[0].t) / 86_400_000) + 1;
  const showPrevious = previous30d !== null && days >= 60;
  const peak = Math.max(...points.map((p) => p.v));
  const scale = SCALES.find((s) => peak <= s.max) ?? SCALES[SCALES.length - 1];

  return (
    <>
      {last30d !== null && (
        <p className={`${styles.reading} num`}>
          <strong>{formatShare(last30d)}</strong> over the last 30 days
          {showPrevious && `, ${formatShare(previous30d)} in the 30 days before`}
          {days < 30 && `. Solana history covers only ${days} of them`}
        </p>
      )}
      <LineChart
        runs={[points]}
        domain={[points[0].t, points[points.length - 1].t]}
        range={[0, scale.max]}
        ticks={scale.ticks}
        unit="share"
        solana
        height={230}
        label={`Solana's daily share of top-pool volume, now ${formatShare(points[points.length - 1].v)}`}
        line={
          scale.max <= 0.5
            ? { value: ghostMaxShare, label: `${formatThresholdPct(ghostMaxShare)} ghost line` }
            : undefined
        }
      />
      <p className={styles.note}>
        Counts only the biggest pool on each of {chains.length} chains, so it can differ from the
        24h share, which counts every pool.
      </p>
    </>
  );
}
