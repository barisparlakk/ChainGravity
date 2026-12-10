import styles from "./Attribution.module.css";

export type AttributionKind = "onchain" | "market" | "both";

interface AttributionProps {
  kind: AttributionKind;
  className?: string;
}

export function Attribution({ kind, className }: AttributionProps) {
  return (
    <div
      className={`${styles.wrap} ${className ?? ""}`.trim()}
      aria-label="Data source attribution"
    >
      {(kind === "onchain" || kind === "both") && (
        <a
          href="https://www.geckoterminal.com/?utm_source=chaingravity&utm_medium=referral"
          target="_blank"
          rel="noopener noreferrer"
          className={styles.link}
        >
          <span className={styles.label}>On-chain data powered by</span>
          <img
            src="/brand/GT-Lockup-1.svg"
            alt="GeckoTerminal"
            width={105}
            height={20}
            className={styles.logoGt}
          />
        </a>
      )}

      {(kind === "market" || kind === "both") && (
        <a
          href="https://www.coingecko.com/en/api?utm_source=chaingravity&utm_medium=referral"
          target="_blank"
          rel="noopener noreferrer"
          className={styles.link}
        >
          <span className={styles.label}>Data powered by</span>
          <img
            src="/brand/CG-Lockup.svg"
            alt="CoinGecko"
            width={91}
            height={20}
            className={styles.logoCg}
          />
        </a>
      )}
    </div>
  );
}
