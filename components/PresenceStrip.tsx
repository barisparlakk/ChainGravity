import type { CSSProperties } from "react";
import type { Regime } from "@/lib/types";
import { formatRegime, formatShare, formatThresholdPct, type RegimeRuleThresholds } from "@/lib/format";
import { presenceX } from "@/lib/presence";
import { TokenLogo } from "./TokenLogo";
import styles from "./PresenceStrip.module.css";

interface PresenceStripProps {
  thresholds: RegimeRuleThresholds;
  /** Tokens drawn at full size. */
  tokens: { id: string; symbol: string; presence: number; lane?: number }[];
  /** Everything else in the same group, as small dots for context. */
  peers: number[];
  lanes?: number;
}

/** The overview's axis, shrunk to a band that places one token (or one wallet's tokens). */
export function PresenceStrip({ thresholds, tokens, peers, lanes = 1 }: PresenceStripProps) {
  const ghostX = presenceX(thresholds.ghostMaxShare) * 100;
  const homeX = presenceX(thresholds.movedInMinShare) * 100;
  const zones: { regime: Regime; left: number; right: number; range: string }[] = [
    { regime: "ghost-bridge", left: 0, right: ghostX, range: `under ${formatThresholdPct(thresholds.ghostMaxShare)}` },
    {
      regime: "outpost",
      left: ghostX,
      right: homeX,
      range: `${formatThresholdPct(thresholds.ghostMaxShare)} to ${formatThresholdPct(thresholds.movedInMinShare)}`,
    },
    { regime: "moved-in", left: homeX, right: 100, range: `${formatThresholdPct(thresholds.movedInMinShare)} or more` },
  ];

  return (
    <div className={styles.strip}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.plot} style={{ "--lanes": lanes } as CSSProperties}>
          {zones.map((z) => (
            <div
              key={z.regime}
              className={styles.zone}
              data-regime={z.regime}
              style={{
                left: z.left === 0 ? "-50vw" : `${z.left}%`,
                right: z.right === 100 ? "-50vw" : `${100 - z.right}%`,
              }}
            />
          ))}
          {zones.map((z) => (
            <p key={z.regime} className={styles.name} data-first={z.left === 0 || undefined} style={{ left: `${z.left}%` }}>
              <strong>{formatRegime(z.regime)}</strong> <span>{z.range}</span>
            </p>
          ))}
          {peers.map((p, i) => (
            <span key={i} className={styles.peer} style={{ left: `${presenceX(p) * 100}%` }} aria-hidden="true" />
          ))}
          {tokens.map((t) => {
            const x = presenceX(t.presence) * 100;
            // The logo stays inside its own zone even when its share sits right on a cutoff.
            const zone = zones.find((z) => x < z.right) ?? zones[2];
            return (
              <div
                key={t.id}
                className={styles.token}
                style={
                  {
                    "--x": `${x}%`,
                    "--from": `${zone.left}%`,
                    "--to": `${zone.right}%`,
                    "--lane": t.lane ?? 0,
                  } as CSSProperties
                }
              >
                <span className={`${styles.value} num`}>{formatShare(t.presence)}</span>
                <TokenLogo id={t.id} symbol={t.symbol} size={56} className={styles.logo} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
