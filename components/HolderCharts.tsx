import type { ChainSide } from "@/lib/types";
import { formatCount, formatSignedPct } from "@/lib/format";
import { parseSeries, splitSeriesSegments } from "@/lib/holder-series";
import { LineChart } from "./LineChart";
import styles from "./Charts.module.css";

/** Solana next to the three biggest other chains that have holder history. */
export function HolderCharts({ solana, others }: { solana: ChainSide; others: ChainSide[] }) {
  const charts = [solana, ...others.filter((c) => c.holders?.series.length).slice(0, 3)]
    .map((chain) => ({ chain, points: parseSeries(chain) }))
    .filter((c) => c.points.length >= 2);

  if (charts.length === 0) {
    return <p className={styles.empty}>CoinGecko has no holder history for this token yet.</p>;
  }

  const t0 = Math.min(...charts.map((c) => c.points[0].time));
  const t1 = Math.max(...charts.map((c) => c.points[c.points.length - 1].time));
  const solanaMissing = !charts.some((c) => c.chain.isSolana);
  let anyGaps = false;

  const panels = charts.map(({ chain, points }) => {
    const { segments, validPoints, hasGaps } = splitSeriesSegments(points);
    if (hasGaps) anyGaps = true;
    const values = validPoints.map((p) => p.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const pad = max === min ? Math.max(1, max * 0.1) : 0;
    const h = chain.holders;
    const growth = h?.latest != null && h.d90 ? h.latest / h.d90 - 1 : null;
    const latest = h?.latest ?? values[values.length - 1];
    return (
      <div key={chain.network}>
        <h3>{chain.networkName}</h3>
        <p className={`${styles.reading} num`}>
          <strong>{formatCount(latest)}</strong>{" "}
          {growth === null ? "under 90 days of history" : `${formatSignedPct(growth)} in 90 days`}
        </p>
        <LineChart
          runs={segments.map((run) => run.map((p) => ({ t: p.time, v: p.value })))}
          domain={[t0, t1]}
          range={[min - pad, max + pad]}
          ticks={max === min ? [max] : [min, max]}
          unit="count"
          solana={chain.isSolana}
          height={130}
          label={`${chain.networkName} holders, now ${formatCount(latest)}`}
        />
      </div>
    );
  });

  return (
    <>
      <div className={styles.multiples}>{panels}</div>
      <p className={styles.note}>
        Each chart has its own vertical scale. Holders are counted per chain, so one wallet on two
        chains counts twice.
        {solanaMissing && " CoinGecko has no Solana holder history for this token yet."}
        {anyGaps &&
          " Gaps are near-zero readings from the source that look like errors, so they are not drawn."}
      </p>
    </>
  );
}
