import Link from "next/link";
import { getIndex } from "@/lib/data";
import {
  formatThresholdPct,
  formatUtcDateTime,
} from "@/lib/format";
import { HomeExplorer } from "@/components/HomeExplorer";
import { toHomeRow } from "@/components/home-rows";
import styles from "./page.module.css";

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

export default async function HomePage() {
  const index = await getIndex();
  const { headline, generatedAt, thresholds, tokens } = index;

  const rows = tokens.map(toHomeRow);

  const cryptoExpansions = tokens.filter(
    (t) =>
      t.group === "crypto" &&
      t.regime !== "solana-native" &&
      t.regime !== "insufficient-data"
  );

  const studied =
    typeof headline.numbers.studied === "number"
      ? headline.numbers.studied
      : typeof headline.numbers.totalScoped === "number"
        ? headline.numbers.totalScoped
        : cryptoExpansions.length;

  const ghostCount =
    typeof headline.numbers.ghostAt2pct === "number"
      ? headline.numbers.ghostAt2pct
      : cryptoExpansions.filter((t) => t.regime === "ghost-bridge").length;

  const movedInCount =
    typeof headline.numbers.movedIn === "number"
      ? headline.numbers.movedIn
      : cryptoExpansions.filter((t) => t.regime === "moved-in").length;

  const ghost1 =
    typeof headline.numbers.ghostAt1pct === "number"
      ? headline.numbers.ghostAt1pct
      : null;
  const ghost5 =
    typeof headline.numbers.ghostAt5pct === "number"
      ? headline.numbers.ghostAt5pct
      : null;

  const medianSharePct =
    typeof headline.numbers.medianSolLiquiditySharePct === "number"
      ? headline.numbers.medianSolLiquiditySharePct
      : computeMedian(
          cryptoExpansions
            .map((t) => t.metrics.solLiquidityShare)
            .filter((v): v is number => typeof v === "number" && Number.isFinite(v))
        ) * 100;

  const ghostShareOfStudiedPct =
    studied > 0 ? ((ghostCount / studied) * 100).toFixed(1) : "0.0";

  const wormholeWraps = tokens.filter(
    (t) => t.mint && !t.mint.error && t.mint.bridge.kind === "wormhole-portal"
  );
  const wormholeCheckedCount = wormholeWraps.length;
  const wormholeMatchedCount = wormholeWraps.filter(
    (t) =>
      t.mint &&
      !t.mint.error &&
      t.mint.bridge.kind === "wormhole-portal" &&
      t.mint.bridge.matchesCoingecko === true
  ).length;

  const ghostCutoffLabel = formatThresholdPct(thresholds.ghostMaxShare);
  const movedInCutoffLabel = formatThresholdPct(thresholds.movedInMinShare);

  return (
    <div className={styles.page}>
      <section className={`container ${styles.headerSection}`} aria-labelledby="page-title">
        <div className={styles.headerRow}>
          <div className={styles.titleBlock}>
            <h1 id="page-title" className={`${styles.title} tabular`}>
              <span className={styles.titleCount}>{ghostCount}</span> of {studied} tokens that
              expanded to Solana are ghost bridges
            </h1>
            <p className={`${styles.subtitle} tabular`}>
              A ghost bridge is a token where Solana holds under {ghostCutoffLabel} of both its
              DEX liquidity and its 24h DEX volume. The median token keeps{" "}
              {medianSharePct.toFixed(1)}% of its liquidity on Solana.
            </p>
          </div>

          <div className={styles.metaChips}>
            <span className={`${styles.snapshotChip} mono tabular`}>
              Snapshot: {formatUtcDateTime(generatedAt)}
            </span>
            <Link href="/methods" className={`${styles.anchorChip} tabular`}>
              <span className={styles.anchorDot} aria-hidden="true" />
              <span>{tokens.length} tokens · Devnet anchored</span>
            </Link>
          </div>
        </div>

        <div className={styles.kpiGrid} aria-label="Snapshot summary metrics">
          <div className={styles.kpiCard}>
            <span className={styles.kpiLabel}>Ghost bridges</span>
            <span className={`${styles.kpiValue} mono tabular`}>
              <span className={styles.kpiGhost}>{ghostCount}</span>
              <span className={styles.kpiDenom}> / {studied}</span>
            </span>
            <span className={`${styles.kpiSub} tabular`}>
              {ghost1 !== null && ghost5 !== null
                ? `${ghost1} at a 1% cutoff · ${ghost5} at 5%`
                : `${ghostShareOfStudiedPct}% of crypto expansions`}
            </span>
          </div>

          <div className={styles.kpiCard}>
            <span className={styles.kpiLabel}>Moved in</span>
            <span className={`${styles.kpiValue} mono tabular`}>
              <span className={styles.kpiMovedIn}>{movedInCount}</span>
              <span className={styles.kpiDenom}> / {studied}</span>
            </span>
            <span className={`${styles.kpiSub} tabular`}>
              {movedInCutoffLabel}+ of liquidity or volume
            </span>
          </div>

          <div className={styles.kpiCard}>
            <span className={styles.kpiLabel}>Median Solana share</span>
            <span className={`${styles.kpiValue} mono tabular`}>
              {medianSharePct.toFixed(1)}%
            </span>
            <span className={`${styles.kpiSub} tabular`}>
              of a token&apos;s DEX liquidity
            </span>
          </div>

          <div className={styles.kpiCard}>
            <span className={styles.kpiLabel}>Wormhole wraps checked</span>
            <span className={`${styles.kpiValue} mono tabular`}>
              <span>{wormholeMatchedCount}</span>
              <span className={styles.kpiDenom}> / {wormholeCheckedCount}</span>
            </span>
            <span className={`${styles.kpiSub} tabular`}>
              match CoinGecko&apos;s contract
            </span>
          </div>
        </div>
      </section>

      <HomeExplorer
        rows={rows}
        ghostMaxShare={thresholds.ghostMaxShare}
        movedInMinShare={thresholds.movedInMinShare}
        fadingHolderDrop={thresholds.fadingHolderDrop}
      />
    </div>
  );
}
