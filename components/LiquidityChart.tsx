"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Regime } from "@/lib/types";
import {
  formatRegime,
  formatShare,
  formatSignedPct,
  formatThresholdPct,
  formatUsd,
} from "@/lib/format";
import { RegimeBadge, RegimeMark } from "./RegimeMark";
import { TokenAvatar } from "./TokenAvatar";
import { restoreImage, type HomeRow } from "./home-rows";
import styles from "./LiquidityChart.module.css";

export interface LiquidityChartProps {
  /** Rows narrowed to the selected asset group. */
  rows: HomeRow[];
  /** Display name of the selected asset group, e.g. "Crypto" or "All". */
  groupName: string;
  ghostMaxShare: number;
  movedInMinShare: number;
  fadingHolderDrop: number;
  /** Non-null when a regime filter or search query is active; non-matching points dim to 0.15. */
  highlightedIds: Set<string> | null;
}

type ChartView = "distribution" | "ghosts" | "moved-in";

const EDGE_SHARE = 0.001; // 0.1%
const LOG_MIN = Math.log10(EDGE_SHARE);
const TOP_PAD = 34;
const BOTTOM_PAD = 32;
const MAX_HEIGHT_WIDE = 310;
const MAX_HEIGHT_COMPACT = 290;

const TICKS = [
  { value: 0.001, label: "0.1%", hideCompact: false },
  { value: 0.01, label: "1%", hideCompact: false },
  { value: 0.02, label: "2%", hideCompact: true },
  { value: 0.1, label: "10%", hideCompact: false },
  { value: 0.25, label: "25%", hideCompact: true },
  { value: 1, label: "100%", hideCompact: false },
] as const;

interface PlacedNode {
  id: string;
  regime: Regime;
  share: number;
  x: number;
  y: number;
  r: number;
  hitR: number;
  edge: boolean;
}

interface ChartLayout {
  nodes: PlacedNode[];
  width: number;
  height: number;
  compact: boolean;
  bandLeft: number;
  bandRight: number;
  axisLeft: number;
  axisRight: number;
  axisY: number;
  ghostX: number;
  movedInX: number;
  midY: number;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function shareToX(share: number, axisLeft: number, axisRight: number): number {
  const clamped = Math.min(1, Math.max(EDGE_SHARE, share));
  const t = (Math.log10(clamped) - LOG_MIN) / (0 - LOG_MIN);
  return round2(axisLeft + t * (axisRight - axisLeft));
}

function radiusFor(mcap: number | null, compact: boolean, scale: number): number {
  const minR = compact ? 3.8 : 4.6;
  const maxR = compact ? 8.2 : 11.2;
  let r: number;
  if (mcap === null || !Number.isFinite(mcap) || mcap <= 0) {
    r = compact ? 4.4 : 5.4;
  } else {
    const t = Math.min(1, Math.max(0, (Math.log10(Math.max(1_000_000, mcap)) - 6) / 5));
    r = minR + t * (maxR - minR);
  }
  return round2(Math.max(3, r * scale));
}

function overlaps(
  placed: { x: number; y: number; r: number }[],
  x: number,
  y: number,
  r: number,
  gap: number
): boolean {
  for (const o of placed) {
    const min = r + o.r + gap;
    const dx = x - o.x;
    if (Math.abs(dx) >= min) continue;
    const dy = y - o.y;
    if (dx * dx + dy * dy < min * min) return true;
  }
  return false;
}

function clampToBoundarySide(
  rawX: number,
  share: number,
  r: number,
  ghostMaxShare: number,
  movedInMinShare: number,
  ghostX: number,
  movedInX: number,
  axisLeft: number,
  axisRight: number
): number {
  const pad = 1.5;
  if (share < ghostMaxShare) {
    const upper = Math.max(axisLeft, ghostX - r - pad);
    return round2(Math.max(axisLeft, Math.min(rawX, upper)));
  }
  if (share < movedInMinShare) {
    const lower = ghostX + r + pad;
    const upper = movedInX - r - pad;
    if (lower <= upper) {
      return round2(Math.max(lower, Math.min(rawX, upper)));
    }
    return round2((ghostX + movedInX) / 2);
  }
  const lower = Math.min(axisRight - r, movedInX + r + pad);
  return round2(Math.max(lower, Math.min(rawX, axisRight - r)));
}

function buildDistributionLayout(
  rows: HomeRow[],
  width: number,
  targetHeight: number | null,
  ghostMaxShare: number,
  movedInMinShare: number
): ChartLayout {
  const compact = width < 480;
  const fillDesktop = targetHeight !== null && !compact;
  const padLeft = compact ? 8 : 14;
  const padRight = compact ? 12 : 20;
  const bandWidth = compact ? 52 : fillDesktop ? 84 : 76;
  const bandLeft = padLeft;
  const bandRight = bandLeft + bandWidth;
  const axisLeft = bandRight + (compact ? 14 : 22);
  const axisRight = Math.max(axisLeft + 140, width - padRight);
  const ghostX = shareToX(ghostMaxShare, axisLeft, axisRight);
  const movedInX = shareToX(movedInMinShare, axisLeft, axisRight);
  const gap = compact ? 2 : fillDesktop && targetHeight >= 320 ? 3.2 : 2.2;
  const cap = fillDesktop ? targetHeight : compact ? MAX_HEIGHT_COMPACT : MAX_HEIGHT_WIDE;

  const plottable = rows.filter(
    (r) =>
      r.regime !== "insufficient-data" &&
      r.liquidityShare !== null &&
      Number.isFinite(r.liquidityShare)
  );

  let scale = fillDesktop && targetHeight >= 320 ? round2(Math.min(1.3, targetHeight / 300)) : 1;
  for (let attempt = 0; attempt < 14; attempt++) {
    const seeds = plottable.map((r) => ({
      id: r.id,
      regime: r.regime,
      share: r.liquidityShare as number,
      marketCapUsd: r.marketCapUsd,
      r: radiusFor(r.marketCapUsd, compact, scale),
      edge: (r.liquidityShare as number) < EDGE_SHARE,
    }));

    // Main log-axis beeswarm: x stays at share position (clamped by share so dots do not cross lines).
    const mainPlaced: { id: string; x: number; y: number; r: number }[] = [];
    const mainOrdered = seeds
      .filter((s) => !s.edge)
      .map((s) => {
        const rawX = shareToX(s.share, axisLeft, axisRight);
        const x = clampToBoundarySide(
          rawX,
          s.share,
          s.r,
          ghostMaxShare,
          movedInMinShare,
          ghostX,
          movedInX,
          axisLeft,
          axisRight
        );
        return { s, x };
      })
      .sort(
        (a, b) =>
          (b.s.marketCapUsd ?? 0) - (a.s.marketCapUsd ?? 0) ||
          a.x - b.x ||
          a.s.id.localeCompare(b.s.id)
      );

    for (const { s, x } of mainOrdered) {
      let y = 0;
      if (overlaps(mainPlaced, x, 0, s.r, gap)) {
        for (let off = 2; off < 600; off += 2) {
          if (!overlaps(mainPlaced, x, -off, s.r, gap)) {
            y = -off;
            break;
          }
          if (!overlaps(mainPlaced, x, off, s.r, gap)) {
            y = off;
            break;
          }
        }
      }
      mainPlaced.push({ id: s.id, x, y, r: s.r });
    }

    // Edge band packer (<0.1%): strictly within [bandLeft, bandRight].
    const edgePlaced: { id: string; x: number; y: number; r: number }[] = [];
    const centerX = (bandLeft + bandRight) / 2;
    const edgeOrdered = seeds
      .filter((s) => s.edge)
      .sort(
        (a, b) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0) || a.id.localeCompare(b.id)
      );

    for (const s of edgeOrdered) {
      const minX = bandLeft + s.r + 1;
      const maxX = bandRight - s.r - 1;
      let spot: { x: number; y: number } | null = null;
      for (let off = 0; off < 600 && !spot; off += 2) {
        const ys = off === 0 ? [0] : [-off, off];
        for (const y of ys) {
          for (let dx = 0; dx <= (maxX - minX) / 2 + 1 && !spot; dx += 2) {
            for (const x of dx === 0 ? [centerX] : [centerX - dx, centerX + dx]) {
              if (x < minX || x > maxX) continue;
              if (!overlaps(edgePlaced, x, y, s.r, gap)) {
                spot = { x, y };
                break;
              }
            }
          }
          if (spot) break;
        }
      }
      const at = spot ?? { x: centerX, y: 0 };
      edgePlaced.push({ id: s.id, x: round2(at.x), y: at.y, r: s.r });
    }

    let top = -48;
    let bottom = 48;
    for (const p of [...mainPlaced, ...edgePlaced]) {
      top = Math.min(top, p.y - p.r);
      bottom = Math.max(bottom, p.y + p.r);
    }

    const neededMidY = TOP_PAD + 14 - top;
    const neededAxisY = Math.max(neededMidY + bottom + 14, TOP_PAD + 152);
    const neededHeight = Math.ceil(neededAxisY + BOTTOM_PAD);

    if (neededHeight <= cap || scale <= 0.48 || attempt === 13) {
      const height = fillDesktop ? targetHeight : neededHeight;
      const axisY = fillDesktop ? targetHeight - BOTTOM_PAD : neededAxisY;
      const midY = fillDesktop
        ? (TOP_PAD + axisY) / 2 - (top + bottom) / 2
        : neededMidY;

      const byId = new Map(seeds.map((s) => [s.id, s]));
      const positioned = [...mainPlaced, ...edgePlaced].map((p) => {
        const seed = byId.get(p.id)!;
        return {
          id: seed.id,
          regime: seed.regime,
          share: seed.share,
          x: round2(p.x),
          y: round2(midY + p.y),
          r: p.r,
          edge: seed.edge,
        };
      });

      const nodes: PlacedNode[] = positioned.map((node) => {
        const minHitR = Math.max(node.r + 3, 12); // >= 24px diameter
        let hitR = minHitR;
        if (compact) {
          let nearestDist = Infinity;
          for (const other of positioned) {
            if (other.id === node.id) continue;
            const d = Math.hypot(node.x - other.x, node.y - other.y);
            if (d < nearestDist) nearestDist = d;
          }
          const compactTarget = nearestDist >= 28 ? 14 : Math.min(14, nearestDist / 2);
          hitR = Math.max(minHitR, compactTarget);
        }
        return { ...node, hitR: round2(hitR) };
      });

      return {
        nodes,
        width,
        height,
        compact,
        bandLeft,
        bandRight,
        axisLeft,
        axisRight,
        axisY: round2(axisY),
        ghostX,
        movedInX,
        midY: round2(midY),
      };
    }

    scale = round2(scale * 0.9);
  }

  return {
    nodes: [],
    width,
    height: fillDesktop ? targetHeight : 220,
    compact,
    bandLeft,
    bandRight,
    axisLeft,
    axisRight,
    axisY: fillDesktop ? targetHeight - BOTTOM_PAD : 188,
    ghostX,
    movedInX,
    midY: fillDesktop ? (TOP_PAD + targetHeight - BOTTOM_PAD) / 2 : 112,
  };
}

function regimeColor(regime: Regime): string {
  switch (regime) {
    case "ghost-bridge":
      return "#f87171";
    case "outpost":
      return "#fbbf24";
    case "moved-in":
      return "#34d399";
    case "solana-native":
      return "#60a5fa";
    case "insufficient-data":
      return "#768096";
  }
}

function formatTooltipBridge(row: HomeRow): string {
  if (row.bridgeKind === "wormhole-portal") {
    if (row.wormholeMatchesCoingecko === false) return "Wormhole mismatch!";
    return "Wormhole wrap";
  }
  if (row.bridgeKind === "fixed-supply") return "Fixed supply";
  if (row.bridgeKind === "authority") return "Issuer mint";
  return row.bridge;
}

export function LiquidityChart({
  rows,
  groupName,
  ghostMaxShare,
  movedInMinShare,
  fadingHolderDrop,
  highlightedIds,
}: LiquidityChartProps) {
  const router = useRouter();
  const canvasRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<ChartView>("distribution");
  const [size, setSize] = useState<{ width: number; height: number | null }>({
    width: 680,
    height: null,
  });
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const mql = window.matchMedia("(min-width: 960px)");
    const update = () => {
      const nextWidth = Math.max(280, Math.floor(el.clientWidth));
      const measuredH = mql.matches ? Math.floor(el.clientHeight) : null;
      const nextHeight = measuredH !== null && measuredH >= 200 ? measuredH : null;
      setSize((prev) =>
        prev.width === nextWidth && prev.height === nextHeight
          ? prev
          : { width: nextWidth, height: nextHeight }
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    mql.addEventListener("change", update);
    return () => {
      observer.disconnect();
      mql.removeEventListener("change", update);
    };
  }, [view]);

  const rowById = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);

  const layout = useMemo(
    () => buildDistributionLayout(rows, size.width, size.height, ghostMaxShare, movedInMinShare),
    [rows, size.width, size.height, ghostMaxShare, movedInMinShare]
  );

  const topGhosts = useMemo(
    () =>
      rows
        .filter((r) => r.regime === "ghost-bridge")
        .sort((a, b) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0) || a.id.localeCompare(b.id))
        .slice(0, 10),
    [rows]
  );

  const topMovedIn = useMemo(
    () =>
      rows
        .filter((r) => r.regime === "moved-in")
        .sort((a, b) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0) || a.id.localeCompare(b.id))
        .slice(0, 10),
    [rows]
  );

  const ghostCount = useMemo(
    () => rows.filter((r) => r.regime === "ghost-bridge").length,
    [rows]
  );
  const movedInCount = useMemo(
    () => rows.filter((r) => r.regime === "moved-in").length,
    [rows]
  );

  const activeNode = activeId ? layout.nodes.find((n) => n.id === activeId) ?? null : null;
  const activeRow = activeNode ? rowById.get(activeNode.id) ?? null : null;

  const title =
    view === "distribution"
      ? "Solana liquidity share distribution"
      : view === "ghosts"
        ? "Top ghost bridges by market cap"
        : "Top moved-in tokens by market cap";

  const groupQualifier = groupName === "All" ? "" : ` ${groupName.toLowerCase()}`;
  const groupInClause = groupName === "All" ? "" : ` in ${groupName.toLowerCase()}`;

  const subtitle =
    view === "distribution"
      ? `${layout.nodes.length}${groupQualifier} tokens by Solana's share of DEX liquidity`
      : view === "ghosts"
        ? `Top ${topGhosts.length} of ${ghostCount} ghost bridges${groupInClause}`
        : `Top ${topMovedIn.length} of ${movedInCount} moved-in tokens${groupInClause}`;

  const useShortRefLabels = layout.compact || layout.movedInX - layout.ghostX < 116;
  const movedInLabelClipsRight =
    !useShortRefLabels && layout.movedInX + 48 > layout.width - 6;

  const tooltipStyle = useMemo(() => {
    if (!activeNode) return undefined;
    const tipWidth = 236;
    const margin = 10;
    const preferRight = activeNode.x + activeNode.r + 14 + tipWidth <= layout.width - margin;
    const left = preferRight
      ? activeNode.x + activeNode.r + 12
      : Math.max(margin, activeNode.x - activeNode.r - 12 - tipWidth);
    const top = Math.min(Math.max(8, activeNode.y - 68), Math.max(8, layout.height - 144));
    return { left: `${left}px`, top: `${top}px` };
  }, [activeNode, layout.width, layout.height]);

  const dividerX = round2((layout.bandRight + layout.axisLeft) / 2);
  const hGridYs = [
    round2(TOP_PAD + (layout.axisY - TOP_PAD) * 0.25),
    round2(TOP_PAD + (layout.axisY - TOP_PAD) * 0.5),
    round2(TOP_PAD + (layout.axisY - TOP_PAD) * 0.75),
  ];

  return (
    <section className={styles.panel} aria-label={title}>
      <div className={styles.header}>
        <div className={styles.titleBlock}>
          <h2 className={styles.title}>{title}</h2>
          <p className={`${styles.subtitle} tabular`}>{subtitle}</p>
        </div>

        <div className={styles.segmented} role="group" aria-label="Chart view">
          <button
            type="button"
            aria-pressed={view === "distribution"}
            onClick={() => setView("distribution")}
            className={`${styles.segBtn} ${view === "distribution" ? styles.segBtnActive : ""}`}
          >
            Distribution
          </button>
          <button
            type="button"
            aria-pressed={view === "ghosts"}
            onClick={() => setView("ghosts")}
            className={`${styles.segBtn} ${view === "ghosts" ? styles.segBtnActive : ""}`}
          >
            Top ghosts
          </button>
          <button
            type="button"
            aria-pressed={view === "moved-in"}
            onClick={() => setView("moved-in")}
            className={`${styles.segBtn} ${view === "moved-in" ? styles.segBtnActive : ""}`}
          >
            Top moved in
          </button>
        </div>
      </div>

      {view === "distribution" && (
        <>
          <div ref={canvasRef} className={styles.canvasWrap}>
            <svg
              width={layout.width}
              height={layout.height}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              role="img"
              aria-label={`Log-scale Solana liquidity share distribution for ${layout.nodes.length}${groupQualifier} tokens`}
              className={styles.svg}
            >
              {/* Faint horizontal gridlines */}
              {hGridYs.map((gy) => (
                <line
                  key={gy}
                  x1={layout.bandLeft}
                  y1={gy}
                  x2={layout.axisRight}
                  y2={gy}
                  stroke="#1e2330"
                  strokeWidth="1"
                />
              ))}

              {/* Edge band divider */}
              <line
                x1={dividerX}
                y1={TOP_PAD}
                x2={dividerX}
                y2={layout.axisY}
                stroke="#222736"
                strokeWidth="1"
                strokeDasharray="2 3"
              />

              {/* Vertical log-axis gridlines & tick labels */}
              {TICKS.map((tick) => {
                const x = shareToX(tick.value, layout.axisLeft, layout.axisRight);
                const isCutoff = tick.value === ghostMaxShare || tick.value === movedInMinShare;
                return (
                  <g key={tick.label}>
                    {!isCutoff && (
                      <line
                        x1={x}
                        y1={TOP_PAD}
                        x2={x}
                        y2={layout.axisY}
                        stroke="#1e2330"
                        strokeWidth="1"
                      />
                    )}
                    {!(layout.compact && tick.hideCompact) && (
                      <text
                        x={x}
                        y={layout.axisY + 18}
                        textAnchor={tick.value === 1 ? "end" : "middle"}
                        className={styles.tickLabel}
                      >
                        {tick.label}
                      </text>
                    )}
                  </g>
                );
              })}

              <text
                x={(layout.bandLeft + layout.bandRight) / 2}
                y={layout.axisY + 18}
                textAnchor="middle"
                className={styles.tickLabel}
              >
                &lt;0.1%
              </text>

              {/* Baseline */}
              <line
                x1={layout.bandLeft}
                y1={layout.axisY}
                x2={layout.axisRight}
                y2={layout.axisY}
                stroke="#2a3142"
                strokeWidth="1"
              />

              {/* 2% liquidity reference line */}
              <line
                x1={layout.ghostX}
                y1={TOP_PAD - 6}
                x2={layout.ghostX}
                y2={layout.axisY + 3}
                stroke="#647087"
                strokeWidth="1.25"
                strokeDasharray="4 3"
              />
              <text
                x={layout.ghostX}
                y={18}
                textAnchor="middle"
                className={styles.refLabel}
              >
                {useShortRefLabels
                  ? formatThresholdPct(ghostMaxShare)
                  : `${formatThresholdPct(ghostMaxShare)} of liquidity`}
              </text>

              {/* 25% liquidity reference line */}
              <line
                x1={layout.movedInX}
                y1={TOP_PAD - 6}
                x2={layout.movedInX}
                y2={layout.axisY + 3}
                stroke="#647087"
                strokeWidth="1.25"
                strokeDasharray="4 3"
              />
              <text
                x={movedInLabelClipsRight ? layout.movedInX - 4 : layout.movedInX}
                y={18}
                textAnchor={movedInLabelClipsRight ? "end" : "middle"}
                className={styles.refLabel}
              >
                {useShortRefLabels
                  ? formatThresholdPct(movedInMinShare)
                  : `${formatThresholdPct(movedInMinShare)} of liquidity`}
              </text>

              {/* Interactive token dots */}
              {layout.nodes.map((node) => {
                const row = rowById.get(node.id);
                if (!row) return null;
                const isActive = activeId === node.id;
                const dimmed = highlightedIds !== null && !highlightedIds.has(node.id);
                const color = regimeColor(node.regime);
                const isGhost = node.regime === "ghost-bridge";
                const label = `${row.symbol} (${row.name}): ${formatShare(node.share)} Solana liquidity share, ${formatShare(row.volumeShare)} 24h volume share, ${formatUsd(row.solLiquidityUsd)}, ${formatRegime(node.regime)}`;

                return (
                  <a
                    key={node.id}
                    href={`/token/${node.id}`}
                    aria-label={label}
                    className={styles.dotLink}
                    onMouseEnter={() => setActiveId(node.id)}
                    onMouseLeave={() => setActiveId((cur) => (cur === node.id ? null : cur))}
                    onFocus={() => setActiveId(node.id)}
                    onBlur={() => setActiveId((cur) => (cur === node.id ? null : cur))}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                        e.preventDefault();
                        router.push(`/token/${node.id}`);
                      }
                    }}
                  >
                    <g opacity={dimmed ? 0.15 : 1}>
                      <circle cx={node.x} cy={node.y} r={node.hitR} fill="transparent" />
                      {node.regime === "solana-native" ? (
                        <>
                          <circle
                            cx={node.x}
                            cy={node.y}
                            r={node.r}
                            fill="#0d1017"
                            stroke={color}
                            strokeWidth="1.8"
                          />
                          <circle
                            cx={node.x}
                            cy={node.y}
                            r={Math.max(1.8, node.r * 0.42)}
                            fill={color}
                          />
                        </>
                      ) : (
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={node.r}
                          fill={isGhost ? "#0d1017" : color}
                          fillOpacity={isActive || isGhost ? 1 : 0.88}
                          stroke={isGhost ? color : "#0d1017"}
                          strokeWidth={isGhost ? 1.8 : 1}
                          strokeDasharray={isGhost ? "3 2" : undefined}
                        />
                      )}
                      {isActive && (
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={node.r + 3}
                          fill="none"
                          stroke="#f3f5f8"
                          strokeWidth="1.5"
                        />
                      )}
                    </g>
                  </a>
                );
              })}
            </svg>

            {activeNode && activeRow && !layout.compact && (
              <div className={styles.tooltip} style={tooltipStyle} role="tooltip">
                <div className={styles.tooltipHead}>
                  <div className={styles.tooltipIdentity}>
                    <span className={styles.tooltipSymbol}>{activeRow.symbol}</span>
                    <span className={styles.tooltipName}>{activeRow.name}</span>
                  </div>
                  <RegimeBadge regime={activeRow.regime} />
                </div>
                <dl className={styles.tooltipMetrics}>
                  <div className={styles.tooltipRow}>
                    <dt>Solana liq</dt>
                    <dd className="mono tabular">
                      {formatUsd(activeRow.solLiquidityUsd)} ({formatShare(activeRow.liquidityShare)})
                    </dd>
                  </div>
                  <div className={styles.tooltipRow}>
                    <dt>24h vol</dt>
                    <dd className="mono tabular">{formatShare(activeRow.volumeShare)}</dd>
                  </div>
                  <div className={styles.tooltipRow}>
                    <dt>90d holders</dt>
                    <dd
                      className={`mono tabular ${
                        activeRow.holderGrowth90d !== null && activeRow.holderGrowth90d > 0
                          ? styles.positiveText
                          : activeRow.holderGrowth90d !== null &&
                              activeRow.holderGrowth90d <= fadingHolderDrop
                            ? styles.negativeText
                            : ""
                      }`}
                    >
                      {formatSignedPct(activeRow.holderGrowth90d)}
                    </dd>
                  </div>
                  <div className={styles.tooltipRow}>
                    <dt>Bridge</dt>
                    <dd
                      className={`mono ${
                        activeRow.wormholeMatchesCoingecko === false ? styles.negativeText : ""
                      }`}
                    >
                      {formatTooltipBridge(activeRow)}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>

          <div className={styles.chartFooter}>
            <div className={styles.chartFooterTop}>
              <div className={styles.legend} aria-label="Regime legend">
                <span className={styles.legendItem}>
                  <RegimeMark regime="ghost-bridge" size={10} />
                  <span>{formatRegime("ghost-bridge")}</span>
                </span>
                <span className={styles.legendItem}>
                  <RegimeMark regime="outpost" size={10} />
                  <span>{formatRegime("outpost")}</span>
                </span>
                <span className={styles.legendItem}>
                  <RegimeMark regime="moved-in" size={10} />
                  <span>{formatRegime("moved-in")}</span>
                </span>
                <span className={styles.legendItem}>
                  <RegimeMark regime="solana-native" size={10} />
                  <span>{formatRegime("solana-native")}</span>
                </span>
              </div>

              <div className={styles.liveHint} aria-live="polite" aria-atomic="true">
                {activeRow ? (
                  <span className="tabular">
                    <strong>{activeRow.symbol}</strong> · {formatUsd(activeRow.solLiquidityUsd)} (
                    {formatShare(activeRow.liquidityShare)} liq, {formatShare(activeRow.volumeShare)}{" "}
                    vol) · {formatRegime(activeRow.regime)}
                  </span>
                ) : (
                  <span>Click any token to inspect</span>
                )}
              </div>
            </div>

            <p className={styles.chartNote}>
              Position is liquidity share. Color is the regime, which also counts 24h volume, so a
              few tokens sit outside their band. Dot size is market cap.
            </p>
          </div>
        </>
      )}

      {view === "ghosts" && (
        <div className={styles.barListWrap}>
          {topGhosts.length === 0 ? (
            <div className={styles.emptyChart}>
              No ghost bridges{groupInClause}.
            </div>
          ) : (
            <div className={styles.barList}>
              <div className={styles.barListHead} aria-hidden="true">
                <span>Token</span>
                <span>Solana liquidity share</span>
                <span className={styles.barHeadRight}>Solana liq</span>
                <span className={styles.barHeadRight}>90d holders</span>
              </div>
              {topGhosts.map((row, idx) => {
                const share = row.liquidityShare ?? 0;
                const solPct = Math.max(0, Math.min(100, share * 100));
                const dimmed = highlightedIds !== null && !highlightedIds.has(row.id);
                const growth = row.holderGrowth90d;
                const growthClass =
                  growth !== null && growth > 0
                    ? styles.positiveText
                    : growth !== null && growth <= fadingHolderDrop
                      ? styles.negativeText
                      : styles.mutedText;

                return (
                  <Link
                    key={row.id}
                    href={`/token/${row.id}`}
                    className={`${styles.barRow} ${dimmed ? styles.barRowDimmed : ""}`}
                  >
                    <div className={styles.barToken}>
                      <span className={`${styles.barRank} mono tabular`}>{idx + 1}</span>
                      <TokenAvatar src={restoreImage(row.image)} symbol={row.symbol} size={20} />
                      <span className={styles.barIdentity}>
                        <span className={styles.barSymbol}>{row.symbol}</span>
                        <span className={styles.barMeta}>
                          {row.marketCapUsd ? formatUsd(row.marketCapUsd) : row.name}
                        </span>
                      </span>
                    </div>

                    <div className={styles.barTrackCol}>
                      <div className={styles.stackedTrack} aria-hidden="true">
                        <div
                          className={styles.ghostBarFill}
                          style={{ width: solPct > 0 ? `max(3px, ${solPct}%)` : "0%" }}
                        />
                        <div className={styles.otherBarFill} style={{ flex: 1 }} />
                      </div>
                      <span className={`${styles.splitLabel} mono tabular`}>
                        <span className={styles.ghostText}>{formatShare(row.liquidityShare)}</span>
                        <span className={styles.vsMuted}> liq · </span>
                        <span>{formatShare(row.volumeShare)}</span>
                        <span className={styles.vsMuted}> 24h vol</span>
                      </span>
                    </div>

                    <span className={`${styles.barUsd} mono tabular`}>
                      {formatUsd(row.solLiquidityUsd)}
                    </span>

                    <span className={`${styles.barGrowth} mono tabular ${growthClass}`}>
                      {formatSignedPct(growth)}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}

      {view === "moved-in" && (
        <div className={styles.barListWrap}>
          {topMovedIn.length === 0 ? (
            <div className={styles.emptyChart}>
              No moved-in tokens{groupInClause}.
            </div>
          ) : (
            <div className={styles.barList}>
              <div className={styles.barListHead} aria-hidden="true">
                <span>Token</span>
                <span>Solana liquidity share</span>
                <span className={styles.barHeadRight}>Solana liq</span>
                <span className={styles.barHeadRight}>90d holders</span>
              </div>
              {topMovedIn.map((row, idx) => {
                const share = row.liquidityShare ?? 0;
                const solPct = Math.max(0, Math.min(100, share * 100));
                const dimmed = highlightedIds !== null && !highlightedIds.has(row.id);
                const growth = row.holderGrowth90d;
                const growthClass =
                  growth !== null && growth > 0
                    ? styles.positiveText
                    : growth !== null && growth <= fadingHolderDrop
                      ? styles.negativeText
                      : styles.mutedText;
                const volQualifies =
                  row.volumeShare !== null && row.volumeShare >= movedInMinShare;

                return (
                  <Link
                    key={row.id}
                    href={`/token/${row.id}`}
                    className={`${styles.barRow} ${dimmed ? styles.barRowDimmed : ""}`}
                  >
                    <div className={styles.barToken}>
                      <span className={`${styles.barRank} mono tabular`}>{idx + 1}</span>
                      <TokenAvatar src={restoreImage(row.image)} symbol={row.symbol} size={20} />
                      <span className={styles.barIdentity}>
                        <span className={styles.barSymbol}>{row.symbol}</span>
                        <span className={styles.barMeta}>
                          {row.marketCapUsd ? formatUsd(row.marketCapUsd) : row.name}
                        </span>
                      </span>
                    </div>

                    <div className={styles.barTrackCol}>
                      <div className={styles.stackedTrack} aria-hidden="true">
                        <div className={styles.movedInBarFill} style={{ width: `${solPct}%` }} />
                      </div>
                      <span className={`${styles.splitLabel} mono tabular`}>
                        <span className={styles.solanaText}>{formatShare(row.liquidityShare)}</span>
                        <span className={styles.vsMuted}> liq · </span>
                        <span className={volQualifies ? styles.solanaText : undefined}>
                          {formatShare(row.volumeShare)}
                        </span>
                        <span className={styles.vsMuted}> 24h vol</span>
                      </span>
                    </div>

                    <span className={`${styles.barUsd} mono tabular`}>
                      {formatUsd(row.solLiquidityUsd)}
                    </span>

                    <span className={`${styles.barGrowth} mono tabular ${growthClass}`}>
                      {formatSignedPct(growth)}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
