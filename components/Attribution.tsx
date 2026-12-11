import styles from "./Attribution.module.css";

export type AttributionKind = "onchain" | "market" | "both";

interface AttributionProps {
  kind: AttributionKind;
  className?: string;
}

const SOURCES = {
  onchain: {
    href: "https://www.geckoterminal.com/?utm_source=chaingravity&utm_medium=referral",
    symbol: "/brand/GT-Symbol.svg",
    lead: "On-chain data powered by",
    name: "GeckoTerminal",
  },
  market: {
    href: "https://www.coingecko.com/en/api?utm_source=chaingravity&utm_medium=referral",
    symbol: "/brand/CG-Symbol.svg",
    lead: "Powered by",
    name: "CoinGecko",
  },
} as const;

export function Attribution({ kind, className }: AttributionProps) {
  const shown = kind === "both" ? (["market", "onchain"] as const) : [kind];
  return (
    <div
      className={`${styles.wrap} ${className ?? ""}`.trim()}
      role="group"
      aria-label="Data sources"
    >
      {shown.map((key) => {
        const source = SOURCES[key];
        return (
          <a
            key={key}
            href={source.href}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.link}
          >
            <img src={source.symbol} alt="" width={24} height={24} />
            <span>
              {source.lead} <strong>{source.name}</strong>
            </span>
            <svg viewBox="0 0 12 12" width={11} height={11} aria-hidden="true">
              <path d="M2 10 10 2M3.5 2H10v6.5" />
            </svg>
          </a>
        );
      })}
    </div>
  );
}
