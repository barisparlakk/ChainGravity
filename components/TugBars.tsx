import type { ChainSide } from "@/lib/types";
import { formatCount, formatShare, formatUsd, plain } from "@/lib/format";
import styles from "./TugBars.module.css";

interface TugBarsProps {
  solana: ChainSide;
  others: ChainSide[];
}

interface BarSegment {
  key: string;
  label: string;
  value: number;
  share: number;
  isSolana: boolean;
  toneClass: string;
}

interface BarSpec {
  id: string;
  title: string;
  subtitle?: string;
  total: number;
  chainCount: number;
  solRawValue: number | null;
  segments: BarSegment[];
  formatValue: (n: number) => string;
  missingReasons: string[];
}

const OTHER_TONE_CLASSES = [
  styles.toneC1,
  styles.toneC2,
  styles.toneC3,
  styles.toneC4,
];

function buildBar(
  id: string,
  title: string,
  chains: ChainSide[],
  extract: (c: ChainSide) => number | null,
  formatValue: (n: number) => string,
  subtitle?: string
): BarSpec {
  const solana = chains.find((c) => c.isSolana);
  const nonSolana = chains.filter((c) => !c.isSolana);

  const solVal = solana ? extract(solana) : null;
  const otherWithVal = nonSolana
    .map((c) => ({ chain: c, value: extract(c) }))
    .filter(
      (entry): entry is { chain: ChainSide; value: number } =>
        entry.value !== null && entry.value > 0
    )
    .sort((a, b) => b.value - a.value);

  const missingReasons: string[] = [];
  for (const c of chains) {
    if (extract(c) === null && c.gaps.length > 0) {
      missingReasons.push(`${c.networkName}: ${plain(c.gaps[0])}`);
    }
  }

  const total =
    (solVal !== null && solVal > 0 ? solVal : 0) +
    otherWithVal.reduce((sum, e) => sum + e.value, 0);

  const chainCount =
    (solVal !== null ? 1 : 0) +
    nonSolana.filter((c) => extract(c) !== null).length;

  const segments: BarSegment[] = [];
  if (total > 0) {
    if (solVal !== null && solVal > 0) {
      segments.push({
        key: "solana",
        label: "Solana",
        value: solVal,
        share: solVal / total,
        isSolana: true,
        toneClass: styles.toneSolana,
      });
    }

    const topFour = otherWithVal.slice(0, 4);
    topFour.forEach((entry, i) => {
      segments.push({
        key: entry.chain.network,
        label: entry.chain.networkName,
        value: entry.value,
        share: entry.value / total,
        isSolana: false,
        toneClass: OTHER_TONE_CLASSES[i] ?? styles.toneOther,
      });
    });

    const remainder = otherWithVal.slice(4);
    if (remainder.length > 0) {
      const remValue = remainder.reduce((s, e) => s + e.value, 0);
      if (remValue > 0) {
        segments.push({
          key: "other-chains",
          label: `Other (${remainder.length})`,
          value: remValue,
          share: remValue / total,
          isSolana: false,
          toneClass: styles.toneOther,
        });
      }
    }
  }

  return {
    id,
    title,
    subtitle,
    total,
    chainCount,
    solRawValue: solVal,
    segments,
    formatValue,
    missingReasons,
  };
}

export function TugBars({ solana, others }: TugBarsProps) {
  const allChains = [solana, ...others];

  const bars: BarSpec[] = [
    buildBar(
      "liquidity",
      "DEX liquidity",
      allChains,
      (c) => c.liquidityUsd,
      formatUsd
    ),
    buildBar(
      "volume",
      "24h trading volume",
      allChains,
      (c) => c.volume24hUsd,
      formatUsd
    ),
    buildBar(
      "holders",
      "Holders",
      allChains,
      (c) => c.holders?.latest ?? null,
      formatCount,
      "Counted per chain; the same wallet on two chains counts once per chain."
    ),
  ];

  return (
    <div className={styles.stack}>
      {bars.map((bar) => {
        const summary =
          bar.segments.length > 0
            ? `${bar.title}: ${bar.segments
                .map(
                  (s) =>
                    `${s.label} ${formatShare(s.share)} (${bar.formatValue(
                      s.value
                    )})`
                )
                .join(", ")}.`
            : `${bar.title}: no non-zero data across compared chains.`;

        return (
          <figure key={bar.id} className={styles.figure}>
            <div className={styles.barHeader}>
              <div className={styles.barHeadingGroup}>
                <h3 className={styles.barTitle}>{bar.title}</h3>
                {bar.subtitle && (
                  <p className={styles.barSubtitle}>{bar.subtitle}</p>
                )}
              </div>
              {bar.total > 0 && (
                <p className={`${styles.barTotal} tabular`}>
                  Total ({bar.chainCount}{" "}
                  {bar.chainCount === 1 ? "chain" : "chains"}):{" "}
                  <strong>{bar.formatValue(bar.total)}</strong>
                </p>
              )}
            </div>

            {bar.segments.length > 0 ? (
              <>
                <div
                  className={styles.track}
                  role="img"
                  aria-label={summary}
                >
                  {bar.segments.map((seg) => {
                    const widthPct = Math.max(seg.share * 100, 0.5);
                    const showInside = seg.share >= 0.18;
                    return (
                      <div
                        key={seg.key}
                        className={`${styles.segment} ${seg.toneClass}`}
                        style={{ width: `${widthPct}%` }}
                        title={`${seg.label}: ${formatShare(
                          seg.share
                        )} (${bar.formatValue(seg.value)})`}
                      >
                        {showInside && (
                          <span className={`${styles.segLabel} tabular`}>
                            {seg.label} {formatShare(seg.share)}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <figcaption className={styles.legend}>
                  {bar.segments.map((seg) => (
                    <span
                      key={seg.key}
                      className={`${styles.legendChip} ${
                        seg.isSolana ? styles.legendChipSolana : ""
                      }`}
                    >
                      <span
                        className={`${styles.swatch} ${seg.toneClass}`}
                        aria-hidden="true"
                      />
                      <span className={styles.legendName}>{seg.label}</span>
                      <span className={`${styles.legendPct} tabular`}>
                        {formatShare(seg.share)}
                      </span>
                      <span className={`${styles.legendAbs} tabular`}>
                        {bar.formatValue(seg.value)}
                      </span>
                    </span>
                  ))}
                  {bar.segments[0]?.key !== "solana" && (
                    <span className={styles.legendChip}>
                      <span
                        className={`${styles.swatch} ${styles.toneSolanaEmpty}`}
                        aria-hidden="true"
                      />
                      <span className={styles.legendName}>Solana</span>
                      <span className={`${styles.legendPct} tabular`}>
                        {bar.solRawValue === null ? "Unavailable" : "0%"}
                      </span>
                    </span>
                  )}
                </figcaption>
              </>
            ) : (
              <p className={styles.emptyBar}>
                No {bar.title.toLowerCase()} figures were available in this
                snapshot.
                {bar.missingReasons.length > 0
                  ? ` Reported gaps: ${bar.missingReasons
                      .slice(0, 3)
                      .join("; ")}.`
                  : ""}
              </p>
            )}
          </figure>
        );
      })}
    </div>
  );
}
