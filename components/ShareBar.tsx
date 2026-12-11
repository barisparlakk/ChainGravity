import type { CSSProperties } from "react";
import styles from "./ShareBar.module.css";

/** A true 0 to 100% bar. Solana is always green; every other chain is grey. */
export function ShareBar({ share, solana = true }: { share: number | null; solana?: boolean }) {
  const pct = share === null || !Number.isFinite(share) ? 0 : Math.min(100, Math.max(0, share * 100));
  return (
    <span className={styles.track} aria-hidden="true">
      <span
        className={styles.fill}
        data-solana={solana || undefined}
        data-sliver={pct > 0 && pct < 2 ? true : undefined}
        style={{ "--pct": `${pct}%` } as CSSProperties}
      />
    </span>
  );
}
