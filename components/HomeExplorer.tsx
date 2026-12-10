"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Group, Regime } from "@/lib/types";
import {
  formatGroup,
  formatRegime,
  formatShare,
  formatSignedPct,
} from "@/lib/format";
import { GhostLineStrip } from "./GhostLineStrip";
import { RegimeMark } from "./RegimeMark";
import { TokenAvatar } from "./TokenAvatar";
import { Attribution } from "./Attribution";
import { restoreImage, type HomeRow } from "./home-rows";
import styles from "./HomeExplorer.module.css";

interface HomeExplorerProps {
  rows: HomeRow[];
  ghostMaxShare: number;
  fadingHolderDrop: number;
  /** Tokens the headline counts (crypto tokens that started on another chain). */
  headlineStudied: number | null;
}

type SortKey =
  | "token"
  | "origin"
  | "liquidity"
  | "volume"
  | "holders"
  | "holderGrowth"
  | "bridge"
  | "regime";

type SortDir = "asc" | "desc";

interface Column {
  key: SortKey;
  label: string;
  /** Read by screen readers before the visible label so short headers stay clear. */
  srPrefix?: string;
  numeric?: boolean;
}

const COLUMNS: Column[] = [
  { key: "token", label: "Token" },
  { key: "origin", label: "Started on" },
  { key: "liquidity", label: "Solana share of liquidity", numeric: true },
  { key: "volume", label: "of 24h volume", srPrefix: "Solana share ", numeric: true },
  { key: "holders", label: "of holders", srPrefix: "Solana share ", numeric: true },
  { key: "holderGrowth", label: "Solana holders, 90 days", numeric: true },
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

const GROUP_ORDER: Group[] = [
  "crypto",
  "stablecoin",
  "tokenized-asset",
  "liquid-staking",
  "wrapped",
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

function sortRows(list: HomeRow[], key: SortKey, dir: SortDir): HomeRow[] {
  return [...list].sort((a, b) => {
    let diff = 0;
    switch (key) {
      case "token":
        diff = compareString(a.symbol, b.symbol, dir);
        break;
      case "origin":
        diff = compareString(a.origin, b.origin, dir);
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
      case "bridge":
        diff = compareString(a.bridge, b.bridge, dir);
        break;
      case "regime":
        diff =
          (REGIME_ORDER.indexOf(a.regime) - REGIME_ORDER.indexOf(b.regime)) *
          (dir === "asc" ? 1 : -1);
        break;
    }
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}

function SortIcon({ state }: { state: "ascending" | "descending" | "none" }) {
  return (
    <svg
      className={styles.sortIcon}
      width="10"
      height="14"
      viewBox="0 0 10 14"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M5 1 1.5 5.5h7z"
        fill="currentColor"
        opacity={state === "descending" ? 0.25 : state === "ascending" ? 1 : 0.5}
      />
      <path
        d="M5 13 1.5 8.5h7z"
        fill="currentColor"
        opacity={state === "ascending" ? 0.25 : state === "descending" ? 1 : 0.5}
      />
    </svg>
  );
}

export function HomeExplorer({
  rows,
  ghostMaxShare,
  fadingHolderDrop,
  headlineStudied,
}: HomeExplorerProps) {
  const [selectedRegime, setSelectedRegime] = useState<Regime | "all">("all");
  const [selectedGroup, setSelectedGroup] = useState<Group | "all">("crypto");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("liquidity");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  const groupCounts = useMemo(() => {
    const counts: Record<Group, number> = {
      crypto: 0,
      stablecoin: 0,
      "tokenized-asset": 0,
      "liquid-staking": 0,
      wrapped: 0,
    };
    for (const row of rows) counts[row.group] += 1;
    return counts;
  }, [rows]);

  // One group choice drives both the strip and the table.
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
        const hay = `${row.symbol} ${row.name} ${row.id} ${row.origin}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return sortRows(list, sortKey, sortDir);
  }, [groupRows, selectedRegime, search, sortKey, sortDir]);

  const highlightedIds = useMemo(() => {
    if (selectedRegime === "all" && search.trim().length === 0) return null;
    return new Set(filteredRows.map((r) => r.id));
  }, [filteredRows, selectedRegime, search]);

  const groupName = selectedGroup === "all" ? "All groups" : formatGroup(selectedGroup);

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "token" || key === "origin" || key === "bridge" || key === "liquidity" ? "asc" : "desc");
    }
  }

  function ariaSortFor(key: SortKey): "ascending" | "descending" | "none" {
    if (sortKey !== key) return "none";
    return sortDir === "asc" ? "ascending" : "descending";
  }

  function resetFilters() {
    setSelectedRegime("all");
    setSearch("");
  }

  return (
    <>
      <section aria-labelledby="ghost-line-heading" className={styles.stripSection}>
        <div className="container">
          <h2 id="ghost-line-heading" className={styles.stripHeading}>
            Solana&apos;s share of DEX liquidity
          </h2>
        </div>

        <GhostLineStrip
          rows={groupRows}
          groupName={groupName}
          ghostMaxShare={ghostMaxShare}
          highlightedIds={highlightedIds}
          headlineStudied={headlineStudied}
          isHeadlineGroup={selectedGroup === "crypto"}
          controls={
        <div
          role="group"
          aria-label="Show tokens from one asset group"
          className={styles.groupFilters}
        >
          <button
            type="button"
            aria-pressed={selectedGroup === "all"}
            onClick={() => setSelectedGroup("all")}
            className={`${styles.groupButton} ${selectedGroup === "all" ? styles.groupButtonActive : ""}`}
          >
            All groups
            <span className={`${styles.groupCount} tabular`}>{rows.length}</span>
          </button>
          {GROUP_ORDER.map((group) => {
            const active = selectedGroup === group;
            return (
              <button
                key={group}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedGroup(group)}
                className={`${styles.groupButton} ${active ? styles.groupButtonActive : ""}`}
              >
                {formatGroup(group)}
                <span className={`${styles.groupCount} tabular`}>{groupCounts[group]}</span>
              </button>
            );
          })}
        </div>
          }
        />
      </section>

      <section aria-labelledby="leaderboard-heading" className={`container ${styles.explorerSection}`}>
        <div className={styles.legendBlock}>
          <div className={styles.legendHeader}>
            <h2 id="leaderboard-heading" className={styles.sectionHeading}>
              Token leaderboard
            </h2>
            <p className={styles.countNote}>
              Showing <span className="tabular">{filteredRows.length}</span> of{" "}
              <span className="tabular">{groupRows.length}</span>{" "}
              {selectedGroup === "all" ? "tokens" : `${groupName.toLowerCase()} tokens`}
            </p>
          </div>

          <div role="group" aria-label="Filter by regime" className={styles.regimeLegend}>
            <button
              type="button"
              aria-pressed={selectedRegime === "all"}
              onClick={() => setSelectedRegime("all")}
              className={`${styles.regimeButton} ${selectedRegime === "all" ? styles.regimeButtonActive : ""}`}
            >
              <span>All regimes</span>
              <span className={`${styles.regimeCount} tabular`}>{groupRows.length}</span>
            </button>
            {REGIME_ORDER.filter(
              (regime) => regime !== "insufficient-data" || regimeCounts[regime] > 0
            ).map((regime) => {
              const active = selectedRegime === regime;
              return (
                <button
                  key={regime}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedRegime((cur) => (cur === regime ? "all" : regime))}
                  className={`${styles.regimeButton} ${active ? styles.regimeButtonActive : ""}`}
                >
                  <RegimeMark regime={regime} size={13} />
                  <span>{formatRegime(regime)}</span>
                  <span className={`${styles.regimeCount} tabular`}>{regimeCounts[regime]}</span>
                </button>
              );
            })}
          </div>
          <p className={styles.regimeNote}>
            Ghost bridge, outpost and moved in are ChainGravity&apos;s own
            labels, not CoinGecko fields.{" "}
            <Link href="/methods">See how they are defined</Link>.
          </p>
        </div>

        <div className={styles.controlsRow}>
          <div className={styles.searchWrap}>
            <label htmlFor="token-search" className="sr-only">
              Search tokens by symbol, name, or origin chain
            </label>
            <input
              id="token-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search symbol or name"
              className={styles.searchInput}
            />
          </div>
        </div>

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
            <option value="liquidity:asc">Solana share of liquidity, lowest first</option>
            <option value="liquidity:desc">Solana share of liquidity, highest first</option>
            <option value="volume:desc">Solana share of 24h volume, highest first</option>
            <option value="holders:desc">Solana share of holders, highest first</option>
            <option value="holderGrowth:desc">Solana holders over 90 days, biggest gain first</option>
            <option value="holderGrowth:asc">Solana holders over 90 days, biggest loss first</option>
            <option value="token:asc">Symbol, A to Z</option>
          </select>
        </div>

        {filteredRows.length === 0 ? (
          <div className={styles.emptyState}>
            <p className={styles.emptyTitle}>No tokens match these filters.</p>
            <p className={styles.emptyBody}>
              Clear the regime filter and the search box, or pick another asset group above the chart.
            </p>
            <button type="button" onClick={resetFilters} className={styles.resetButton}>
              Clear regime and search
            </button>
          </div>
        ) : (
          <table className={styles.table}>
            <caption className="sr-only">
              {groupName} tokens ranked by Solana&apos;s share of their DEX liquidity, with 24h
              volume, holders, holder change over 90 days, origin, bridge check and regime.
            </caption>
            <thead>
              <tr>
                {COLUMNS.map((col) => {
                  const state = ariaSortFor(col.key);
                  return (
                    <th
                      key={col.key}
                      scope="col"
                      aria-sort={state}
                      className={col.numeric ? styles.numCol : undefined}
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={`${styles.sortButton} ${col.numeric ? styles.sortButtonRight : ""}`}
                      >
                        {col.srPrefix && <span className="sr-only">{col.srPrefix}</span>}
                        <span>{col.label}</span>
                        <SortIcon state={state} />
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => {
                const growth = row.holderGrowth90d;
                const isWarningDrop = growth !== null && growth <= fadingHolderDrop;
                return (
                  <tr key={row.id} className={styles.row}>
                    <td>
                      <Link href={`/token/${row.id}`} className={styles.tokenLink}>
                        <TokenAvatar src={restoreImage(row.image)} symbol={row.symbol} size={28} />
                        <span className={styles.tokenIdentity}>
                          <span className={styles.tokenSymbol}>{row.symbol}</span>
                          <span className={styles.tokenName}>{row.name}</span>
                        </span>
                      </Link>
                    </td>
                    <td>
                      <span className={styles.originPlatform}>{row.origin}</span>
                      <span className={styles.originEvidence}>{row.evidence}</span>
                    </td>
                    <td>{formatShare(row.liquidityShare)}</td>
                    <td>{formatShare(row.volumeShare)}</td>
                    <td>{formatShare(row.holderShare)}</td>
                    <td className={isWarningDrop ? styles.warningValue : undefined}>
                      {formatSignedPct(growth)}
                    </td>
                    <td>{row.bridge}</td>
                    <td>
                      <span className={styles.regimeInline}>
                        <RegimeMark regime={row.regime} size={13} />
                        <span>{formatRegime(row.regime)}</span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        <Attribution kind="both" />
      </section>
    </>
  );
}
