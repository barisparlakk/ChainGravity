"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Group, Regime } from "@/lib/types";
import {
  formatCount,
  formatRegime,
  formatShare,
  formatSignedPct,
  formatUsd,
} from "@/lib/format";
import { LiquidityChart } from "./LiquidityChart";
import { RegimeBadge, RegimeMark } from "./RegimeMark";
import { TokenAvatar } from "./TokenAvatar";
import { Attribution } from "./Attribution";
import { restoreImage, type HomeRow } from "./home-rows";
import styles from "./HomeExplorer.module.css";

interface HomeExplorerProps {
  rows: HomeRow[];
  ghostMaxShare: number;
  movedInMinShare: number;
  fadingHolderDrop: number;
}

type SortKey =
  | "token"
  | "marketCap"
  | "solLiquidity"
  | "liquidity"
  | "volume"
  | "holders"
  | "holderGrowth"
  | "bridge"
  | "regime";

type SortDir = "asc" | "desc";

const INITIAL_ROW_LIMIT = 25;

interface Column {
  key: SortKey;
  label: string;
  numeric?: boolean;
}

const COLUMNS: Column[] = [
  { key: "token", label: "Token" },
  { key: "marketCap", label: "Market cap", numeric: true },
  { key: "solLiquidity", label: "Solana liquidity", numeric: true },
  { key: "liquidity", label: "Solana share", numeric: true },
  { key: "volume", label: "24h vol share", numeric: true },
  { key: "holders", label: "Holders share", numeric: true },
  { key: "holderGrowth", label: "90d holders", numeric: true },
  { key: "bridge", label: "Bridge check" },
  { key: "regime", label: "Regime" },
];

const REGIME_ORDER: Regime[] = [
  "ghost-bridge",
  "outpost",
  "moved-in",
  "solana-native",
  "insufficient-data",
];

const GROUP_TABS: { key: Group | "all"; label: string }[] = [
  { key: "crypto", label: "Crypto" },
  { key: "all", label: "All" },
  { key: "stablecoin", label: "Stablecoin" },
  { key: "tokenized-asset", label: "Tokenized asset" },
  { key: "liquid-staking", label: "Liquid staking" },
  { key: "wrapped", label: "Wrapped" },
];

function compareNullableNumber(a: number | null, b: number | null, dir: SortDir): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return dir === "asc" ? a - b : b - a;
}

function compareString(a: string, b: string, dir: SortDir): number {
  const cmp = a.localeCompare(b, "en", { sensitivity: "base" });
  return dir === "asc" ? cmp : -cmp;
}

function bridgePillMeta(row: HomeRow): {
  label: string;
  tone: "verified" | "mismatch" | "fixed" | "issuer" | "neutral";
  sortOrder: number;
} {
  if (row.bridgeKind === "wormhole-portal") {
    if (row.wormholeMatchesCoingecko === false) {
      return { label: "Wormhole !", tone: "mismatch", sortOrder: 0 };
    }
    if (row.wormholeMatchesCoingecko === true) {
      return { label: "Wormhole ✓", tone: "verified", sortOrder: 1 };
    }
    return { label: "Wormhole", tone: "neutral", sortOrder: 2 };
  }
  if (row.bridgeKind === "fixed-supply") {
    return { label: "Fixed supply", tone: "fixed", sortOrder: 3 };
  }
  if (row.bridgeKind === "authority") {
    return { label: "Issuer mint", tone: "issuer", sortOrder: 4 };
  }
  return { label: "Unchecked", tone: "neutral", sortOrder: 5 };
}

function bridgeCsvLabel(row: HomeRow): string {
  if (row.bridgeKind === "wormhole-portal") {
    if (row.wormholeMatchesCoingecko === false) return "Wormhole, contract mismatch";
    if (row.wormholeMatchesCoingecko === true) return "Wormhole, contract matches";
    return "Wormhole";
  }
  if (row.bridgeKind === "fixed-supply") return "Fixed supply";
  if (row.bridgeKind === "authority") return "Issuer mint";
  return "Unchecked";
}

function sortRows(list: HomeRow[], key: SortKey, dir: SortDir): HomeRow[] {
  return [...list].sort((a, b) => {
    let diff = 0;
    switch (key) {
      case "token":
        diff = compareString(a.symbol, b.symbol, dir);
        break;
      case "marketCap":
        diff = compareNullableNumber(a.marketCapUsd, b.marketCapUsd, dir);
        break;
      case "solLiquidity":
        diff = compareNullableNumber(a.solLiquidityUsd, b.solLiquidityUsd, dir);
        break;
      case "liquidity":
        diff = compareNullableNumber(a.liquidityShare, b.liquidityShare, dir);
        break;
      case "volume":
        diff = compareNullableNumber(a.volumeShare, b.volumeShare, dir);
        break;
      case "holders":
        diff = compareNullableNumber(a.holderShare, b.holderShare, dir);
        break;
      case "holderGrowth":
        diff = compareNullableNumber(a.holderGrowth90d, b.holderGrowth90d, dir);
        break;
      case "bridge": {
        const ba = bridgePillMeta(a);
        const bb = bridgePillMeta(b);
        diff = (ba.sortOrder - bb.sortOrder) * (dir === "asc" ? 1 : -1);
        break;
      }
      case "regime":
        diff =
          (REGIME_ORDER.indexOf(a.regime) - REGIME_ORDER.indexOf(b.regime)) *
          (dir === "asc" ? 1 : -1);
        break;
    }
    if (diff !== 0) return diff;
    return (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0) || a.id.localeCompare(b.id);
  });
}

function formatOriginSubtext(row: HomeRow): string {
  if (row.otherChainCount <= 0) return row.origin;
  const suffix = row.otherChainCount === 1 ? "1 chain" : `${row.otherChainCount} chains`;
  return `${row.origin} · ${suffix}`;
}

function csvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (typeof value === "string" && /^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function pctOrBlank(value: number | null): number | "" {
  if (value === null || !Number.isFinite(value)) return "";
  return Math.round(value * 10000) / 100;
}

function exportCsv(rows: HomeRow[]) {
  const header = [
    "Rank",
    "Symbol",
    "Name",
    "Group",
    "Origin",
    "OtherChains",
    "SolanaLiquidityUSD",
    "MarketCapUSD",
    "SolanaLiquiditySharePct",
    "SolanaVolume24hUSD",
    "SolanaVolumeShare24hPct",
    "SolanaHolders",
    "SolanaHolderSharePct",
    "SolanaHolderGrowth90dPct",
    "BridgeCheck",
    "WormholeMatch",
    "Regime",
  ];

  const lines = [
    header.join(","),
    ...rows.map((r, i) =>
      [
        i + 1,
        r.symbol,
        r.name,
        r.group,
        r.origin,
        r.otherChainCount,
        r.solLiquidityUsd !== null ? Math.round(r.solLiquidityUsd) : "",
        r.marketCapUsd !== null ? Math.round(r.marketCapUsd) : "",
        pctOrBlank(r.liquidityShare),
        r.solVolume24hUsd !== null ? Math.round(r.solVolume24hUsd) : "",
        pctOrBlank(r.volumeShare),
        r.solHolders ?? "",
        pctOrBlank(r.holderShare),
        pctOrBlank(r.holderGrowth90d),
        bridgeCsvLabel(r),
        r.wormholeMatchesCoingecko === null ? "" : r.wormholeMatchesCoingecko ? "true" : "false",
        formatRegime(r.regime),
      ]
        .map(csvCell)
        .join(",")
    ),
  ];

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "chaingravity-solana.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function SortIcon({ state }: { state: "ascending" | "descending" | "none" }) {
  return (
    <svg
      className={styles.sortIcon}
      width="9"
      height="12"
      viewBox="0 0 10 14"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M5 1 1.5 5.5h7z"
        fill="currentColor"
        opacity={state === "descending" ? 0.2 : state === "ascending" ? 1 : 0.4}
      />
      <path
        d="M5 13 1.5 8.5h7z"
        fill="currentColor"
        opacity={state === "ascending" ? 0.2 : state === "descending" ? 1 : 0.4}
      />
    </svg>
  );
}

interface NotableSignal {
  key: string;
  label: string;
  row: HomeRow;
  primaryStat: string;
  secondaryStat: string;
  tone: "ghost" | "moved-in" | "outpost" | "divergence" | "warning";
}

function regimeBarColor(regime: Regime): string {
  switch (regime) {
    case "ghost-bridge":
      return "var(--ghost)";
    case "outpost":
      return "var(--outpost)";
    case "moved-in":
      return "var(--moved-in)";
    case "solana-native":
      return "var(--native)";
    case "insufficient-data":
      return "var(--text-muted)";
  }
}

export function HomeExplorer({
  rows,
  ghostMaxShare,
  movedInMinShare,
  fadingHolderDrop,
}: HomeExplorerProps) {
  const [selectedGroup, setSelectedGroup] = useState<Group | "all">("crypto");
  const [selectedRegime, setSelectedRegime] = useState<Regime | "all">("all");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("marketCap");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [showAllRows, setShowAllRows] = useState(false);

  const groupCounts = useMemo(() => {
    const counts: Record<Group | "all", number> = {
      all: rows.length,
      crypto: 0,
      stablecoin: 0,
      "tokenized-asset": 0,
      "liquid-staking": 0,
      wrapped: 0,
    };
    for (const row of rows) counts[row.group] += 1;
    return counts;
  }, [rows]);

  const groupRows = useMemo(
    () => (selectedGroup === "all" ? rows : rows.filter((r) => r.group === selectedGroup)),
    [rows, selectedGroup]
  );

  const regimeCounts = useMemo(() => {
    const counts: Record<Regime, number> = {
      "ghost-bridge": 0,
      outpost: 0,
      "moved-in": 0,
      "solana-native": 0,
      "insufficient-data": 0,
    };
    for (const row of groupRows) counts[row.regime] += 1;
    return counts;
  }, [groupRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = groupRows.filter((row) => {
      if (selectedRegime !== "all" && row.regime !== selectedRegime) return false;
      if (q) {
        const hay = `${row.symbol} ${row.name} ${row.id} ${row.origin} ${row.bridge}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return sortRows(list, sortKey, sortDir);
  }, [groupRows, selectedRegime, search, sortKey, sortDir]);

  const visibleRows = useMemo(
    () => (showAllRows ? filteredRows : filteredRows.slice(0, INITIAL_ROW_LIMIT)),
    [filteredRows, showAllRows]
  );

  const countDenominator =
    visibleRows.length < filteredRows.length ? filteredRows.length : groupRows.length;

  const highlightedIds = useMemo(() => {
    if (selectedRegime === "all" && search.trim().length === 0) return null;
    return new Set(filteredRows.map((r) => r.id));
  }, [filteredRows, selectedRegime, search]);

  const groupName =
    GROUP_TABS.find((t) => t.key === selectedGroup)?.label ?? "All";

  const visibleRegimes = useMemo(
    () =>
      REGIME_ORDER.filter(
        (regime) => regime !== "insufficient-data" || regimeCounts[regime] > 0
      ),
    [regimeCounts]
  );

  const signals = useMemo<NotableSignal[]>(() => {
    const list: NotableSignal[] = [];

    const topGhost = [...groupRows]
      .filter((r) => r.regime === "ghost-bridge")
      .sort((a, b) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0) || a.id.localeCompare(b.id))[0];
    if (topGhost) {
      list.push({
        key: "largest-ghost",
        label: "Largest ghost bridge",
        row: topGhost,
        primaryStat: `${formatShare(topGhost.liquidityShare)} liq`,
        secondaryStat:
          topGhost.holderGrowth90d !== null
            ? `${formatSignedPct(topGhost.holderGrowth90d)} 90d holders`
            : formatUsd(topGhost.solLiquidityUsd),
        tone: "ghost",
      });
    }

    const topMovedIn = [...groupRows]
      .filter((r) => r.regime === "moved-in")
      .sort((a, b) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0) || a.id.localeCompare(b.id))[0];
    if (topMovedIn) {
      list.push({
        key: "largest-moved-in",
        label: "Largest moved in",
        row: topMovedIn,
        primaryStat: `${formatShare(topMovedIn.liquidityShare)} liq`,
        secondaryStat: formatUsd(topMovedIn.solLiquidityUsd),
        tone: "moved-in",
      });
    }

    const divergenceCandidates = [...groupRows]
      .filter(
        (r) =>
          (r.regime === "ghost-bridge" || r.regime === "outpost") &&
          r.holderGrowth90d !== null &&
          r.holderGrowth90d > 0
      )
      .sort(
        (a, b) =>
          (b.holderGrowth90d as number) - (a.holderGrowth90d as number) ||
          a.id.localeCompare(b.id)
      );
    const fastestGrowth =
      divergenceCandidates.find((r) => r.id !== topGhost?.id) ?? divergenceCandidates[0];
    if (fastestGrowth) {
      list.push({
        key: "holder-divergence",
        label: "Fastest 90d holder growth",
        row: fastestGrowth,
        primaryStat: `${formatSignedPct(fastestGrowth.holderGrowth90d)} 90d`,
        secondaryStat: `${formatShare(fastestGrowth.liquidityShare)} liq · ${formatRegime(fastestGrowth.regime)}`,
        tone: "divergence",
      });
    }

    const mismatch = groupRows.find((r) => r.wormholeMatchesCoingecko === false);
    if (mismatch) {
      list.push({
        key: "wormhole-mismatch",
        label: "Contract mismatch",
        row: mismatch,
        primaryStat: `${formatShare(mismatch.liquidityShare)} liq`,
        secondaryStat: "Wormhole record vs CoinGecko",
        tone: "warning",
      });
    } else {
      const topOutpost = [...groupRows]
        .filter((r) => r.regime === "outpost")
        .sort(
          (a, b) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0) || a.id.localeCompare(b.id)
        )[0];
      if (topOutpost) {
        list.push({
          key: "largest-outpost",
          label: "Largest outpost",
          row: topOutpost,
          primaryStat: `${formatShare(topOutpost.liquidityShare)} liq`,
          secondaryStat: formatUsd(topOutpost.solLiquidityUsd),
          tone: "outpost",
        });
      }
    }

    return list;
  }, [groupRows]);

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(
        key === "token" || key === "bridge" || key === "liquidity" ? "asc" : "desc"
      );
    }
  }

  function ariaSortFor(key: SortKey): "ascending" | "descending" | "none" {
    if (sortKey !== key) return "none";
    return sortDir === "asc" ? "ascending" : "descending";
  }

  function handleGroupChange(nextGroup: Group | "all") {
    setSelectedGroup(nextGroup);
    setShowAllRows(false);
  }

  function toggleRegime(regime: Regime) {
    setSelectedRegime((cur) => (cur === regime ? "all" : regime));
  }

  function resetFilters() {
    setSelectedRegime("all");
    setSearch("");
  }

  return (
    <div className={`container ${styles.explorer}`}>
      {/* Group Filter Tabs */}
      <div
        role="group"
        aria-label="Filter by asset group"
        className={styles.groupBar}
      >
        {GROUP_TABS.map((tab) => {
          const active = selectedGroup === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              aria-pressed={active}
              onClick={() => handleGroupChange(tab.key)}
              className={`${styles.groupTab} ${active ? styles.groupTabActive : ""}`}
            >
              <span>{tab.label}</span>
              <span className={`${styles.groupBadge} mono tabular`}>
                {groupCounts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* 2-Column Split Analytics Workspace */}
      <div className={styles.analyticsGrid}>
        <LiquidityChart
          rows={groupRows}
          groupName={groupName}
          ghostMaxShare={ghostMaxShare}
          movedInMinShare={movedInMinShare}
          fadingHolderDrop={fadingHolderDrop}
          highlightedIds={highlightedIds}
        />

        <aside className={styles.sidebar} aria-label="Regime breakdown and notable signals">
          <div className={styles.sideSection}>
            <div className={styles.sideHeader}>
              <h2 className={styles.sideTitle}>Regime breakdown</h2>
              <span className={`${styles.sideMeta} mono tabular`}>
                {groupRows.length} {groupRows.length === 1 ? "token" : "tokens"}
              </span>
            </div>

            {/* Stacked Horizontal Proportion Bar */}
            <div
              className={styles.stackedBar}
              role="img"
              aria-label={`Regime proportions across ${groupRows.length} ${groupName.toLowerCase()} tokens`}
            >
              {visibleRegimes.map((regime) => {
                const count = regimeCounts[regime];
                if (count === 0 || groupRows.length === 0) return null;
                const pct = (count / groupRows.length) * 100;
                const dimmed = selectedRegime !== "all" && selectedRegime !== regime;
                return (
                  <span
                    key={regime}
                    title={`${formatRegime(regime)}: ${count} (${pct.toFixed(1)}%)`}
                    className={styles.stackedSegment}
                    style={{
                      width: `${pct}%`,
                      background: regimeBarColor(regime),
                      opacity: dimmed ? 0.25 : 1,
                    }}
                  />
                );
              })}
            </div>

            {/* Clickable Breakdown Rows */}
            <div className={styles.breakdownList} role="group" aria-label="Toggle regime filter">
              {visibleRegimes.map((regime) => {
                const count = regimeCounts[regime];
                const pct = groupRows.length > 0 ? (count / groupRows.length) * 100 : 0;
                const active = selectedRegime === regime;
                return (
                  <button
                    key={regime}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleRegime(regime)}
                    className={`${styles.breakdownRow} ${active ? styles.breakdownRowActive : ""}`}
                  >
                    <span className={styles.breakdownLabel}>
                      <RegimeMark regime={regime} size={11} />
                      <span>{formatRegime(regime)}</span>
                    </span>
                    <span className={`${styles.breakdownNums} mono tabular`}>
                      <span className={styles.breakdownCount}>{count}</span>
                      <span className={styles.breakdownPct}>{pct.toFixed(1)}%</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.sideDivider} />

          <div className={styles.sideSection}>
            <div className={styles.sideHeader}>
              <h2 className={styles.sideTitle}>Notable signals</h2>
              <span className={styles.sideMeta}>{groupName}</span>
            </div>

            <div className={styles.signalList}>
              {signals.map((sig) => (
                <Link
                  key={sig.key}
                  href={`/token/${sig.row.id}`}
                  className={`${styles.signalCard} ${
                    sig.tone === "warning" ? styles.signalCardWarning : ""
                  }`}
                >
                  <div className={styles.signalTop}>
                    <span className={styles.signalLabel}>{sig.label}</span>
                    <span
                      className={`${styles.signalStat} mono tabular ${
                        sig.tone === "ghost"
                          ? styles.statGhost
                          : sig.tone === "moved-in" || sig.tone === "divergence"
                            ? styles.statPositive
                            : styles.statOutpost
                      }`}
                    >
                      {sig.primaryStat}
                    </span>
                  </div>
                  <div className={styles.signalBottom}>
                    <span className={styles.signalToken}>
                      <TokenAvatar
                        src={restoreImage(sig.row.image)}
                        symbol={sig.row.symbol}
                        size={18}
                      />
                      <span className={styles.signalSymbol}>{sig.row.symbol}</span>
                      <span className={styles.signalName}>{sig.row.name}</span>
                    </span>
                    <span
                      className={`${styles.signalSub} ${
                        sig.tone === "warning" ? "" : "mono "
                      }tabular`}
                    >
                      {sig.secondaryStat}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Dense Institutional Screener Table Container */}
      <section className={styles.screenerPanel} aria-labelledby="screener-heading">
        <h2 id="screener-heading" className="sr-only">
          Solana multi-chain liquidity screener
        </h2>

        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>
            <div className={styles.searchBox}>
              <svg
                className={styles.searchIcon}
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="7" cy="7" r="4.75" stroke="currentColor" strokeWidth="1.5" />
                <path
                  d="M10.75 10.75L14 14"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <label htmlFor="token-search" className="sr-only">
                Search token, symbol, or origin chain
              </label>
              <input
                id="token-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search token, symbol, or origin chain..."
                className={styles.searchInput}
              />
            </div>

            <div
              role="group"
              aria-label="Quick regime filters"
              className={styles.regimeTabs}
            >
              <button
                type="button"
                aria-pressed={selectedRegime === "all"}
                onClick={() => setSelectedRegime("all")}
                className={`${styles.regimeTab} ${
                  selectedRegime === "all" ? styles.regimeTabActive : ""
                }`}
              >
                All
              </button>
              {visibleRegimes.map((regime) => {
                const active = selectedRegime === regime;
                return (
                  <button
                    key={regime}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleRegime(regime)}
                    className={`${styles.regimeTab} ${active ? styles.regimeTabActive : ""}`}
                  >
                    <RegimeMark regime={regime} size={10} />
                    <span>{formatRegime(regime)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.toolbarRight}>
            <span className={`${styles.rowCount} mono tabular`}>
              Showing {visibleRows.length} of {countDenominator}
            </span>
            <button
              type="button"
              onClick={() => exportCsv(filteredRows)}
              disabled={filteredRows.length === 0}
              className={styles.csvBtn}
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M8 2.5v7.5m0 0L5.25 7.25M8 10l2.75-2.75M2.75 12.25h10.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>.csv</span>
            </button>
          </div>
        </div>

        {/* Mobile Sort Dropdown (< 880px) */}
        <div className={styles.mobileSortBar}>
          <label htmlFor="mobile-sort" className={styles.mobileSortLabel}>
            Sort by
          </label>
          <select
            id="mobile-sort"
            value={`${sortKey}:${sortDir}`}
            onChange={(e) => {
              const [k, d] = e.target.value.split(":") as [SortKey, SortDir];
              setSortKey(k);
              setSortDir(d);
            }}
            className={styles.mobileSortSelect}
          >
            <option value="marketCap:desc">Market cap (highest first)</option>
            <option value="liquidity:asc">Solana share (lowest first)</option>
            <option value="liquidity:desc">Solana share (highest first)</option>
            <option value="solLiquidity:desc">Solana liquidity USD (highest first)</option>
            <option value="volume:desc">24h vol share (highest first)</option>
            <option value="holders:desc">Holders share (highest first)</option>
            <option value="holderGrowth:desc">90d holders (biggest gain)</option>
            <option value="holderGrowth:asc">90d holders (biggest drop)</option>
            <option value="token:asc">Token (A to Z)</option>
          </select>
        </div>

        {filteredRows.length === 0 ? (
          <div className={styles.emptyState}>
            <p className={styles.emptyTitle}>No tokens match the current filters.</p>
            <p className={styles.emptyBody}>
              Clear the regime filter or search query, or switch asset groups above.
            </p>
            <button type="button" onClick={resetFilters} className={styles.resetButton}>
              Reset filters
            </button>
          </div>
        ) : (
          <div className={styles.tableFrame}>
            <table className={styles.table}>
              <caption className="sr-only">
                {groupName} tokens on Solana ranked by market cap, Solana liquidity USD, Solana
                liquidity share, 24h volume share, holders share, 90-day holder change, bridge
                check, and regime.
              </caption>
              <thead>
                <tr>
                  <th scope="col" className={styles.rankCol}>
                    #
                  </th>
                  {COLUMNS.map((col) => {
                    const state = ariaSortFor(col.key);
                    return (
                      <th
                        key={col.key}
                        scope="col"
                        aria-sort={state}
                        className={col.numeric ? styles.numHead : undefined}
                      >
                        <button
                          type="button"
                          onClick={() => handleSort(col.key)}
                          className={`${styles.sortButton} ${
                            col.numeric ? styles.sortButtonRight : ""
                          }`}
                        >
                          <span>{col.label}</span>
                          <SortIcon state={state} />
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row, idx) => {
                  const growth = row.holderGrowth90d;
                  const growthTone =
                    growth !== null && growth > 0
                      ? styles.growthPositive
                      : growth !== null && growth <= fadingHolderDrop
                        ? styles.growthNegative
                        : styles.growthNeutral;
                  const sharePct =
                    row.liquidityShare !== null
                      ? Math.max(0, Math.min(100, row.liquidityShare * 100))
                      : 0;
                  const bridgeMeta = bridgePillMeta(row);

                  return (
                    <tr key={row.id} className={styles.row}>
                      <td className={`${styles.rankCell} mono tabular`}>{idx + 1}</td>

                      <td className={styles.tokenCell}>
                        <Link href={`/token/${row.id}`} className={styles.tokenLink}>
                          <TokenAvatar
                            src={restoreImage(row.image)}
                            symbol={row.symbol}
                            size={24}
                          />
                          <span className={styles.tokenText}>
                            <span className={styles.tokenPrimary}>
                              <span className={styles.tokenSymbol}>{row.symbol}</span>
                              <span className={styles.tokenName}>{row.name}</span>
                            </span>
                            <span className={styles.originTag}>
                              {formatOriginSubtext(row)}
                            </span>
                          </span>
                        </Link>
                      </td>

                      <td className={`${styles.numCell} ${styles.marketCapCell} mono tabular`}>
                        <span className={styles.cellMain}>{formatUsd(row.marketCapUsd)}</span>
                      </td>

                      <td className={`${styles.numCell} ${styles.solLiqCell} mono tabular`}>
                        <span className={styles.cellMain}>{formatUsd(row.solLiquidityUsd)}</span>
                      </td>

                      <td className={`${styles.numCell} ${styles.shareCell} mono tabular`}>
                        <div className={styles.shareCellInner}>
                          <span className={styles.shareVal}>
                            {formatShare(row.liquidityShare)}
                          </span>
                          <div className={styles.shareBarTrack} aria-hidden="true">
                            <div
                              className={styles.shareBarFill}
                              style={{
                                width: sharePct > 0 ? `max(2px, ${sharePct}%)` : "0%",
                                background: regimeBarColor(row.regime),
                              }}
                            />
                            <span
                              className={styles.shareCutoffMark}
                              style={{ left: `${ghostMaxShare * 100}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className={`${styles.numCell} ${styles.volCell} mono tabular`}>
                        <span className={styles.cellMain}>{formatShare(row.volumeShare)}</span>
                        <span className={styles.cellSub}>{formatUsd(row.solVolume24hUsd)}</span>
                      </td>

                      <td className={`${styles.numCell} ${styles.holdersCell} mono tabular`}>
                        <span className={styles.cellMain}>{formatShare(row.holderShare)}</span>
                        <span className={styles.cellSub}>{formatCount(row.solHolders)}</span>
                      </td>

                      <td
                        className={`${styles.numCell} ${styles.growthCell} mono tabular ${growthTone}`}
                      >
                        {formatSignedPct(growth)}
                      </td>

                      <td className={styles.bridgeCell}>
                        <span
                          className={`${styles.bridgePill} mono`}
                          data-tone={bridgeMeta.tone}
                          title={row.bridge}
                        >
                          {bridgeMeta.label}
                        </span>
                      </td>

                      <td className={styles.regimeCell}>
                        <RegimeBadge regime={row.regime} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filteredRows.length > INITIAL_ROW_LIMIT && (
              <div className={styles.tableFooter}>
                <button
                  type="button"
                  onClick={() => setShowAllRows((prev) => !prev)}
                  className={styles.showMoreBtn}
                >
                  {showAllRows ? "Show fewer" : `Show all ${filteredRows.length} tokens`}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      <Attribution kind="both" className={styles.attribution} />
    </div>
  );
}
