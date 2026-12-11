"use client";

import { useState, type CSSProperties, type PointerEvent } from "react";
import { formatCount, formatShare, formatUtcDate } from "@/lib/format";
import styles from "./LineChart.module.css";

export interface ChartPoint {
  /** Unix milliseconds. */
  t: number;
  v: number;
}

interface LineChartProps {
  /** Each run is drawn on its own, so a gap in the data stays a gap. */
  runs: ChartPoint[][];
  domain: [number, number];
  range: [number, number];
  ticks: number[];
  unit: "count" | "share";
  solana: boolean;
  height: number;
  label: string;
  /** Horizontal reference, e.g. the ghost cutoff. */
  line?: { value: number; label: string };
}

export function LineChart({ runs, domain, range, ticks, unit, solana, height, label, line }: LineChartProps) {
  const [active, setActive] = useState<ChartPoint | null>(null);
  const format = unit === "count" ? formatCount : formatShare;
  const [t0, t1] = domain;
  const [y0, y1] = range;
  const x = (t: number) => ((t - t0) / Math.max(1, t1 - t0)) * 100;
  const y = (v: number) => (1 - (v - y0) / Math.max(1e-12, y1 - y0)) * 100;
  const points = runs.flat();
  const last = points[points.length - 1];
  const shown = active ?? last;

  function track(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const t = t0 + ((e.clientX - box.left) / box.width) * (t1 - t0);
    let best = points[0];
    for (const p of points) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
    setActive(best);
  }

  return (
    <div className={`${styles.chart} num`} data-solana={solana || undefined}>
      <div
        className={styles.plot}
        style={{ height }}
        role="img"
        aria-label={label}
        onPointerMove={track}
        onPointerLeave={() => setActive(null)}
      >
        {ticks.map((tick) => (
          <span key={tick} className={styles.tick} style={{ top: `${y(tick)}%` }}>
            <span>{format(tick)}</span>
          </span>
        ))}
        {line && (
          <span className={styles.reference} style={{ top: `${y(line.value)}%` }}>
            <span>{line.label}</span>
          </span>
        )}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {runs.map((run, i) => (
            <polyline
              key={i}
              points={run.map((p) => `${x(p.t).toFixed(3)},${y(p.v).toFixed(3)}`).join(" ")}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <span
          className={styles.dot}
          style={{ left: `${x(shown.t)}%`, top: `${y(shown.v)}%` }}
          aria-hidden="true"
        />
        {active && (
          <span
            className={styles.readout}
            style={{ "--x": `${x(active.t)}%`, top: `${y(active.v)}%` } as CSSProperties}
            data-flip={x(active.t) > 60 || undefined}
            aria-hidden="true"
          >
            <strong>{format(active.v)}</strong> {formatUtcDate(new Date(active.t).toISOString())}
          </span>
        )}
      </div>
      <div className={styles.dates} aria-hidden="true">
        <span>{formatUtcDate(new Date(t0).toISOString())}</span>
        <span>{formatUtcDate(new Date(t1).toISOString())}</span>
      </div>
    </div>
  );
}
