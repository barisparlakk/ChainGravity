"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Regime } from "@/lib/types";
import {
  formatRegime,
  formatShare,
  formatThresholdPct,
  formatUsd,
} from "@/lib/format";
import { Attribution } from "./Attribution";
import type { HomeRow } from "./home-rows";
import {
  EDGE_SHARE,
  layoutStrip,
  shareToX,
  type StripInput,
} from "./strip-layout";
import styles from "./GhostLineStrip.module.css";

interface GhostLineStripProps {
  /** Rows already narrowed to the selected group. */
  rows: HomeRow[];
  /** Name of the selected group, e.g. "Crypto" or "All groups". */
  groupName: string;
  ghostMaxShare: number;
  /** Rows that match the regime filter and search; others are drawn muted. */
  highlightedIds: Set<string> | null;
  /** Number of tokens the headline counts (crypto tokens that started on another chain). */
  headlineStudied: number | null;
  /** Whether the selected group is the one the headline counts. */
  isHeadlineGroup: boolean;
  /** Group chips, rendered under the chart. */
  controls: React.ReactNode;
}

const TICKS = [
  { value: 0.001, label: "0.1%" },
  { value: 0.01, label: "1%" },
  { value: 0.1, label: "10%" },
  { value: 1, label: "100%" },
];

function Mark({
  regime,
  r,
  x,
  y,
  muted,
}: {
  regime: Regime;
  r: number;
  x: number;
  y: number;
  muted: boolean;
}) {
  const stroke = muted ? "var(--other)" : "var(--solana)";
  if (regime === "ghost-bridge") {
    return (
      <circle
        cx={x}
        cy={y}
        r={r}
        fill="var(--paper)"
        stroke={stroke}
        strokeWidth="2"
        strokeDasharray={r < 5 ? "2.4 1.8" : "3.2 2.4"}
      />
    );
  }
  if (regime === "moved-in") {
    return <circle cx={x} cy={y} r={r} fill={stroke} />;
  }
  if (regime === "outpost") {
    return (
      <circle
        cx={x}
        cy={y}
        r={r}
        fill={muted ? "var(--other)" : "var(--outpost)"}
        stroke={stroke}
        strokeWidth="1.5"
      />
    );
  }
  // Born on Solana: a ring with a solid core.
  return (
    <>
      <circle
        cx={x}
        cy={y}
        r={r}
        fill="var(--paper)"
        stroke={stroke}
        strokeWidth="2.2"
      />
      <circle cx={x} cy={y} r={Math.max(2, r * 0.42)} fill={stroke} />
    </>
  );
}

export function GhostLineStrip({
  rows,
  groupName,
  ghostMaxShare,
  highlightedIds,
  headlineStudied,
  isHeadlineGroup,
  controls,
}: GhostLineStripProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1060);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(Math.max(300, Math.floor(el.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const plottable = useMemo(
    () =>
      rows.filter(
        (r) =>
          r.regime !== "insufficient-data" &&
          r.liquidityShare !== null &&
          Number.isFinite(r.liquidityShare)
      ),
    [rows]
  );
  const rowById = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);

  const layout = useMemo(() => {
    const inputs: StripInput[] = plottable.map((r) => ({
      id: r.id,
      regime: r.regime,
      share: r.liquidityShare as number,
      marketCapUsd: r.marketCapUsd,
    }));
    return layoutStrip(inputs, width);
  }, [plottable, width]);

  const { compact } = layout;
  const omittedCount = rows.length - layout.nodes.length;
  const ghostCount = layout.nodes.filter((n) => n.regime === "ghost-bridge").length;
  const nativeCount = layout.nodes.filter((n) => n.regime === "solana-native").length;
  const edgeCount = layout.nodes.filter((n) => n.edge).length;
  const ghostX = shareToX(ghostMaxShare, layout.axisLeft, layout.axisRight);
  const dividerX = layout.bandRight + (compact ? 9 : 17);
  const labelY = layout.axisY + 18;
  const active = activeId ? layout.nodes.find((n) => n.id === activeId) ?? null : null;
  const activeRow = active ? rowById.get(active.id) ?? null : null;

  const reconciles =
    isHeadlineGroup &&
    headlineStudied !== null &&
    layout.nodes.length - nativeCount === headlineStudied;

  const caption = (
    <>
      <strong>{groupName}</strong>:{" "}
      <span className="tabular">{layout.nodes.length}</span>{" "}
      {layout.nodes.length === 1 ? "token" : "tokens"} plotted,{" "}
      <span className="tabular">{ghostCount}</span> under the{" "}
      {formatThresholdPct(ghostMaxShare)} ghost line.
      {nativeCount > 0 && (
        <>
          {" "}
          <span className="tabular">{nativeCount}</span> started on Solana
          (drawn as rings)
          {reconciles && (
            <>
              , which leaves the <span className="tabular">{headlineStudied}</span>{" "}
              counted in the headline
            </>
          )}
          .
        </>
      )}
      {omittedCount > 0 && (
        <>
          {" "}
          <span className="tabular">{omittedCount}</span>{" "}
          {omittedCount === 1 ? "token has" : "tokens have"} too little
          liquidity data to place.
        </>
      )}
    </>
  );

  const summaryText =
    `Horizontal log-scale plot of ${layout.nodes.length} ${groupName.toLowerCase()} tokens by Solana's share of their DEX liquidity. ` +
    `${ghostCount} fall under the ${formatThresholdPct(ghostMaxShare)} ghost line and ${edgeCount} sit at the edge for zero or under 0.1%. ` +
    (omittedCount > 0
      ? `${omittedCount} ${omittedCount === 1 ? "token is" : "tokens are"} left out for lack of liquidity data. `
      : "") +
    `The leaderboard below lists the same numbers.`;

  return (
    <div className={styles.wrap}>
      <div className={styles.stripBand}>
        <div ref={containerRef} className={styles.stripInner}>
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            role="img"
            aria-label={`Ghost line chart: Solana's share of DEX liquidity for ${layout.nodes.length} ${groupName.toLowerCase()} tokens`}
            aria-describedby="ghost-line-desc"
            className={styles.svg}
          >
            <desc id="ghost-line-desc">{summaryText}</desc>

            {/* Edge band for zero and under 0.1% */}
            <rect
              x={layout.bandLeft}
              y={26}
              width={layout.bandRight - layout.bandLeft}
              height={layout.axisY - 26}
              fill="var(--paper-subtle)"
            />
            <line
              x1={dividerX}
              y1={26}
              x2={dividerX}
              y2={layout.axisY}
              stroke="var(--rule)"
              strokeWidth="1"
              strokeDasharray="2 3"
            />

            {TICKS.map((tick) => {
              const x = shareToX(tick.value, layout.axisLeft, layout.axisRight);
              return (
                <g key={tick.label}>
                  <line
                    x1={x}
                    y1={28}
                    x2={x}
                    y2={layout.axisY}
                    stroke="var(--rule)"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={labelY + 2}
                    textAnchor={tick.value === 1 ? "end" : "middle"}
                    className={styles.tickLabel}
                  >
                    {tick.label}
                  </text>
                </g>
              );
            })}

            <text
              x={(layout.bandLeft + layout.bandRight) / 2}
              y={labelY + 2}
              textAnchor="middle"
              className={styles.pinLabel}
            >
              0 / under {formatThresholdPct(EDGE_SHARE)}
            </text>

            <line
              x1={layout.bandLeft}
              y1={layout.axisY}
              x2={layout.axisRight}
              y2={layout.axisY}
              stroke="var(--ink)"
              strokeWidth="1"
              opacity="0.4"
            />

            <line
              x1={ghostX}
              y1={22}
              x2={ghostX}
              y2={layout.axisY + 4}
              stroke="var(--solana)"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text
              x={ghostX}
              y={14}
              textAnchor="middle"
              className={styles.ghostRuleLabel}
            >
              Ghost line, {formatThresholdPct(ghostMaxShare)}
            </text>

            {layout.nodes.map((node, i) => {
              const row = rowById.get(node.id);
              if (!row) return null;
              const isActive = activeId === node.id;
              const muted = highlightedIds !== null && !highlightedIds.has(node.id);
              const label = `${row.symbol}, ${row.name}: ${formatShare(node.share)} on Solana, ${formatRegime(node.regime)}`;
              return (
                <a
                  key={node.id}
                  href={`/token/${node.id}`}
                  aria-label={label}
                  className={styles.nodeLink}
                  onMouseEnter={() => setActiveId(node.id)}
                  onMouseLeave={() =>
                    setActiveId((cur) => (cur === node.id ? null : cur))
                  }
                  onFocus={() => setActiveId(node.id)}
                  onBlur={() =>
                    setActiveId((cur) => (cur === node.id ? null : cur))
                  }
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                      e.preventDefault();
                      router.push(`/token/${node.id}`);
                    }
                  }}
                >
                  <g
                    className={styles.nodeGroup}
                    style={
                      {
                        "--dy": `${Math.round(layout.axisY / 2 - node.y)}px`,
                        animationDelay: `${Math.min(360, i * 8)}ms`,
                      } as React.CSSProperties
                    }
                  >
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={Math.max(node.r + 4, 14)}
                      fill="transparent"
                    />
                    <Mark regime={node.regime} r={node.r} x={node.x} y={node.y} muted={muted} />
                    {isActive && (
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={node.r + 4}
                        fill="none"
                        stroke="var(--ink)"
                        strokeWidth="2"
                      />
                    )}
                  </g>
                </a>
              );
            })}
          </svg>

          {active && activeRow && !compact && (
            <div
              className={styles.tooltip}
              style={{
                left: `${Math.min(Math.max(active.x, 90), layout.width - 90)}px`,
                top: `${Math.max(4, active.y - active.r - 40)}px`,
              }}
              aria-hidden="true"
            >
              <span className={styles.tooltipSymbol}>{activeRow.symbol}</span>{" "}
              <span className="tabular">{formatShare(active.share)}</span>
            </div>
          )}
        </div>
      </div>

      <div className="container">
        {controls}
        <p className={styles.caption}>{caption}</p>
        <div className={styles.readout} aria-live="polite" aria-atomic="true">
          {activeRow && active ? (
            <>
              <span className={styles.readoutSymbol}>{activeRow.symbol}</span>
              <span className={styles.readoutName}>{activeRow.name}</span>
              <span className={`${styles.readoutMetric} tabular`}>
                {formatShare(active.share)} on Solana
              </span>
              <span className={styles.readoutRegime}>
                {formatRegime(active.regime)}
                {activeRow.marketCapUsd !== null
                  ? `, market cap ${formatUsd(activeRow.marketCapUsd)}`
                  : ""}
              </span>
            </>
          ) : (
            <span className={styles.readoutIdle}>
              Point at or tab to a circle to read it. Select it to open the
              token report.
            </span>
          )}
        </div>
        <div className={styles.footRow}>
          <p className={styles.legendNote}>
            Hollow dashed circles are ghost bridges. Solid circles moved in,
            lighter circles are outposts, rings started on Solana. Circle size
            follows market cap.
          </p>
          <Attribution kind="onchain" className={styles.stripAttribution} />
        </div>
      </div>
    </div>
  );
}
