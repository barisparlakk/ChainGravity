"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Group, Regime } from "@/lib/types";
import {
  formatCount,
  formatGroupNoun,
  formatRegime,
  formatShare,
  formatSignedPct,
  formatUsd,
  type RegimeRuleThresholds,
} from "@/lib/format";
import { presenceOf } from "@/lib/presence";
import { mintLabel, sortRows, toCsv, type SortDir, type SortKey } from "@/lib/token-table";
import { Attribution } from "./Attribution";
import type { HomeRow } from "./home-rows";
import { PresenceField, type FieldToken } from "./PresenceField";
import { RegimeLabel, RegimeMark } from "./Regime";
import { ShareBar } from "./ShareBar";
import { TokenLogo } from "./TokenLogo";
import styles from "./Explorer.module.css";

const PAGE_SIZE = 25;

const GROUPS: { group: Group; label: string }[] = [
  { group: "crypto", label: "Crypto" },
  { group: "stablecoin", label: "Stablecoins" },
  { group: "tokenized-asset", label: "Tokenized assets" },
  { group: "wrapped", label: "Wrapped coins" },
  { group: "liquid-staking", label: "Liquid staking" },
];

const REGIME_FILTERS: Regime[] = ["ghost-bridge", "outpost", "moved-in", "solana-native"];

const COLUMNS: { key: SortKey; label: string; numeric?: boolean; className?: string }[] = [
  { key: "token", label: "Token" },
  { key: "regime", label: "Verdict", className: "wide" },
  { key: "liquidityShare", label: "Liquidity share", numeric: true, className: "bar" },
  { key: "volumeShare", label: "24h volume share", numeric: true, className: "bar" },
  { key: "solLiquidity", label: "Solana liquidity", numeric: true, className: "wide" },
  { key: "holders", label: "Solana holders", numeric: true, className: "wide" },
  { key: "holderGrowth", label: "Holders, 90 days", numeric: true, className: "wide" },
  { key: "mint", label: "Solana mint", className: "widest" },
  { key: "marketCap", label: "Market cap", numeric: true, className: "wide" },
];

function download(rows: HomeRow[]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "chaingravity-solana.csv";
  a.click();
  URL.revokeObjectURL(url);
}

interface ExplorerProps {
  rows: HomeRow[];
  thresholds: RegimeRuleThresholds;
  children?: React.ReactNode;
}

export function Explorer({ rows, thresholds, children }: ExplorerProps) {
  const [group, setGroup] = useState<Group>("crypto");
  const [regime, setRegime] = useState<Regime | "all">("all");
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: "marketCap", dir: "desc" });
  const [expanded, setExpanded] = useState(false);

  const groupRows = useMemo(() => rows.filter((r) => r.group === group), [rows, group]);
  const noun = formatGroupNoun(group);

  const fieldTokens = useMemo<FieldToken[]>(
    () =>
      groupRows.flatMap((r) => {
        const presence = presenceOf({
          solLiquidityShare: r.liquidityShare,
          solVolumeShare24h: r.volumeShare,
        });
        if (presence === null || r.regime === "solana-native" || r.regime === "insufficient-data") return [];
        return [{ ...r, presence }];
      }),
    [groupRows]
  );

  const matching = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = groupRows.filter(
      (r) =>
        (regime === "all" || r.regime === regime) &&
        (!q ||
          r.symbol.toLowerCase().includes(q) ||
          r.name.toLowerCase().includes(q) ||
          r.origin.toLowerCase().includes(q))
    );
    return sortRows(list, sort.key, sort.dir);
  }, [groupRows, regime, filter, sort]);

  const visible = expanded ? matching : matching.slice(0, PAGE_SIZE);

  function sortBy(key: SortKey) {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "token" || key === "regime" || key === "mint" ? "asc" : "desc" }
    );
  }

  return (
    <>
      <div className={`container ${styles.groups}`}>
        <div role="group" aria-label="Kind of token" className={styles.tabs}>
          {GROUPS.map((g) => (
            <button
              key={g.group}
              type="button"
              aria-pressed={g.group === group}
              onClick={() => {
                setGroup(g.group);
                setRegime("all");
                setExpanded(false);
              }}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <PresenceField key={group} tokens={fieldTokens} thresholds={thresholds} noun={noun} />

      {children}

      <section className={`container ${styles.tableSection}`} aria-labelledby="table-heading">
        <div className={styles.tableHead}>
          <h2 id="table-heading" className="num">
            {groupRows.length} {noun}
          </h2>
          <div className={styles.tools}>
            <input
              type="search"
              aria-label="Filter the table by token or origin chain"
              placeholder="Filter by name or origin"
              className={styles.filter}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <button type="button" className="button" onClick={() => download(matching)}>
              Download CSV
            </button>
          </div>
        </div>

        <div role="group" aria-label="Filter by verdict" className={`${styles.verdicts} num`}>
          <button type="button" aria-pressed={regime === "all"} onClick={() => setRegime("all")}>
            All {groupRows.length}
          </button>
          {REGIME_FILTERS.map((r) => {
            const count = groupRows.filter((row) => row.regime === r).length;
            if (count === 0) return null;
            return (
              <button key={r} type="button" aria-pressed={regime === r} onClick={() => setRegime(r)}>
                <RegimeMark regime={r} />
                {formatRegime(r)} {count}
              </button>
            );
          })}
        </div>

        <div className={styles.mobileSort}>
          <label htmlFor="sort">Sort by</label>
          <select
            id="sort"
            value={`${sort.key}:${sort.dir}`}
            onChange={(e) => {
              const [key, dir] = e.target.value.split(":") as [SortKey, SortDir];
              setSort({ key, dir });
            }}
          >
            <option value="marketCap:desc">Market cap</option>
            <option value="liquidityShare:asc">Least liquidity on Solana</option>
            <option value="liquidityShare:desc">Most liquidity on Solana</option>
            <option value="volumeShare:desc">Most volume on Solana</option>
            <option value="holderGrowth:desc">Fastest holder growth</option>
            <option value="token:asc">Name</option>
            {!["marketCap:desc", "liquidityShare:asc", "liquidityShare:desc", "volumeShare:desc", "holderGrowth:desc", "token:asc"].includes(
              `${sort.key}:${sort.dir}`
            ) && <option value={`${sort.key}:${sort.dir}`}>Custom</option>}
          </select>
        </div>

        <table className={`${styles.table} num`}>
          <caption className="sr-only">
            How much of each token is on Solana. Shares compare Solana with every other chain the
            token trades on.
          </caption>
          <thead>
            <tr>
              {COLUMNS.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  data-numeric={col.numeric || undefined}
                  data-col={col.className}
                  aria-sort={sort.key === col.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                >
                  <button type="button" onClick={() => sortBy(col.key)}>
                    {col.label}
                    <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden="true">
                      <path d="M1 3h7L4.5 7.5z" fill="currentColor" />
                    </svg>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.id}>
                <th scope="row">
                  <Link href={`/token/${r.id}`} prefetch={false} className={styles.token}>
                    <TokenLogo id={r.id} symbol={r.symbol} size={32} />
                    <span className={styles.identity}>
                      <span className={styles.symbol}>
                        {r.symbol}
                        <span className={styles.inlineMark}>
                          <RegimeMark regime={r.regime} size={12} />
                          <span className="sr-only">{formatRegime(r.regime)}</span>
                        </span>
                      </span>
                      <span className={styles.name}>{r.name}</span>
                    </span>
                  </Link>
                </th>
                <td data-col="wide">
                  <RegimeLabel regime={r.regime} />
                </td>
                <td data-numeric data-col="bar">
                  {formatShare(r.liquidityShare)}
                  <ShareBar share={r.liquidityShare} />
                </td>
                <td data-numeric data-col="bar">
                  {formatShare(r.volumeShare)}
                  <ShareBar share={r.volumeShare} />
                </td>
                <td data-numeric data-col="wide">
                  {formatUsd(r.solLiquidityUsd)}
                </td>
                <td data-numeric data-col="wide">
                  {formatCount(r.solHolders)}
                </td>
                <td
                  data-numeric
                  data-col="wide"
                  data-fall={(r.holderGrowth90d !== null && r.holderGrowth90d < -0.0005) || undefined}
                >
                  {formatSignedPct(r.holderGrowth90d)}
                </td>
                <td data-col="widest" data-fall={r.wormholeMatchesCoingecko === false || undefined}>
                  {mintLabel(r)}
                </td>
                <td data-numeric data-col="wide">
                  {formatUsd(r.marketCapUsd)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {matching.length === 0 && (
          <p className={styles.empty}>
            No {noun} match this filter.{" "}
            <button
              type="button"
              onClick={() => {
                setFilter("");
                setRegime("all");
              }}
            >
              Clear it
            </button>
          </p>
        )}

        <div className={styles.tableFoot}>
          {matching.length > PAGE_SIZE ? (
            <button type="button" className="button" onClick={() => setExpanded((v) => !v)}>
              {expanded ? `Show the first ${PAGE_SIZE}` : `Show all ${matching.length}`}
            </button>
          ) : (
            <span />
          )}
          <Attribution kind="both" />
        </div>
      </section>
    </>
  );
}
