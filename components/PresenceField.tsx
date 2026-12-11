"use client";

import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import type { Regime } from "@/lib/types";
import {
  formatRegime,
  formatRegimeCount,
  formatShare,
  formatSignedPct,
  formatThresholdPct,
  type RegimeRuleThresholds,
} from "@/lib/format";
import { PRESENCE_TICKS, pileTokens, presenceX } from "@/lib/presence";
import { RegimeMark } from "./Regime";
import { TokenLogo } from "./TokenLogo";
import styles from "./PresenceField.module.css";

export interface FieldToken {
  id: string;
  symbol: string;
  name: string;
  regime: Regime;
  presence: number;
  marketCapUsd: number | null;
  liquidityShare: number | null;
  volumeShare: number | null;
  holderGrowth90d: number | null;
}

interface PresenceFieldProps {
  tokens: FieldToken[];
  thresholds: RegimeRuleThresholds;
  /** Plain name of what is plotted, e.g. "crypto tokens". */
  noun: string;
}

const PLOT = 1264;

export function PresenceField({ tokens, thresholds, noun }: PresenceFieldProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const { ghostMaxShare, movedInMinShare } = thresholds;
  const ghost = formatThresholdPct(ghostMaxShare);
  const home = formatThresholdPct(movedInMinShare);

  const zones = [
    { regime: "ghost-bridge" as const, range: `under ${ghost}`, from: 0, to: ghostMaxShare },
    { regime: "outpost" as const, range: `${ghost} to ${home}`, from: ghostMaxShare, to: movedInMinShare },
    { regime: "moved-in" as const, range: `${home} or more`, from: movedInMinShare, to: 1 },
  ].map((zone) => ({
    ...zone,
    tokens: tokens
      .filter((t) => t.regime === zone.regime)
      .sort((a, b) => a.presence - b.presence || a.id.localeCompare(b.id)),
  }));

  const cellW = 53;
  const { positions, lanes } = useMemo(
    () =>
      pileTokens(
        tokens.map((t) => ({ id: t.id, presence: t.presence, weight: t.marketCapUsd ?? 0 })),
        cellW / PLOT,
        [ghostMaxShare, movedInMinShare]
      ),
    [tokens, ghostMaxShare, movedInMinShare]
  );
  const byId = new Map(tokens.map((t) => [t.id, t]));
  const active = hovered ? byId.get(hovered) : undefined;
  const activePos = positions.find((p) => p.id === hovered);

  // A token can sit past the moved-in line and still be an outpost when its holders are leaving.
  const offZone = tokens.filter(
    (t) => t.regime === "outpost" && t.presence >= movedInMinShare
  );

  return (
    <div className={styles.field}>
      <div className={`container ${styles.desktop}`}>
        <div className={styles.plot} style={{ "--lanes": Math.max(lanes, 3) } as CSSProperties}>
          {zones.map((zone) => (
            <div
              key={zone.regime}
              className={styles.zone}
              data-regime={zone.regime}
              style={{
                left: zone.from === 0 ? "-50vw" : `${presenceX(zone.from) * 100}%`,
                right: zone.to === 1 ? "-50vw" : `${(1 - presenceX(zone.to)) * 100}%`,
              }}
            />
          ))}

          {zones.map((zone) => (
            <div
              key={zone.regime}
              className={styles.zoneHead}
              style={{
                left: `${presenceX(zone.from) * 100}%`,
                paddingLeft: zone.from === 0 ? 0 : undefined,
              }}
            >
              <p className={styles.zoneCount}>
                {formatRegimeCount(zone.regime, zone.tokens.length)}
              </p>
              <p className={styles.zoneRange}>{zone.range}</p>
            </div>
          ))}

          <ul className={styles.pile} aria-label={`${tokens.length} ${noun} by share on Solana`}>
            {positions.map((pos) => {
              const token = byId.get(pos.id);
              if (!token) return null;
              return (
                <li
                  key={pos.id}
                  className={styles.token}
                  data-regime={token.regime}
                  data-active={pos.id === hovered || undefined}
                  style={{ left: `${pos.x * 100}%`, "--lane": pos.lane } as CSSProperties}
                >
                  <Link
                    href={`/token/${pos.id}`}
                    prefetch={false}
                    aria-label={`${token.name}: ${formatRegime(token.regime)}, ${formatShare(token.presence)} on Solana`}
                    onPointerEnter={() => setHovered(pos.id)}
                    onPointerLeave={() => setHovered(null)}
                    onFocus={() => setHovered(pos.id)}
                    onBlur={() => setHovered(null)}
                  >
                    <TokenLogo id={pos.id} symbol={token.symbol} size={44} className={styles.logo} />
                    <span className={styles.ticker}>{token.symbol}</span>
                  </Link>
                </li>
              );
            })}
          </ul>

          {active && activePos && (
            <div
              className={styles.tip}
              data-edge={activePos.x < 0.12 ? "start" : activePos.x > 0.88 ? "end" : undefined}
              style={{ left: `${activePos.x * 100}%`, "--lane": activePos.lane } as CSSProperties}
              aria-hidden="true"
            >
              <strong>{active.name}</strong>
              <dl className="num">
                <div>
                  <dt>DEX liquidity on Solana</dt>
                  <dd>{formatShare(active.liquidityShare)}</dd>
                </div>
                <div>
                  <dt>24h volume on Solana</dt>
                  <dd>{formatShare(active.volumeShare)}</dd>
                </div>
                <div>
                  <dt>Solana holders, 90 days</dt>
                  <dd>{formatSignedPct(active.holderGrowth90d)}</dd>
                </div>
              </dl>
            </div>
          )}
        </div>

        <div className={`${styles.axis} num`} aria-hidden="true">
          {PRESENCE_TICKS.map((tick) => (
            <span
              key={tick}
              data-cutoff={tick === ghostMaxShare || tick === movedInMinShare || undefined}
              data-edge={tick === 0 ? "start" : tick === 1 ? "end" : undefined}
              style={{ left: `${presenceX(tick) * 100}%` }}
            >
              {formatThresholdPct(tick)}
            </span>
          ))}
        </div>
      </div>

      <div className={styles.mobile}>
        {zones.map((zone) => (
          <section key={zone.regime} className={styles.mobileZone} data-regime={zone.regime}>
            <p className={styles.zoneCount}>
              {formatRegimeCount(zone.regime, zone.tokens.length)}
            </p>
            <p className={styles.zoneRange}>{zone.range}</p>
            <ul className={styles.mobileTokens}>
              {zone.tokens.map((t) => (
                <li key={t.id} data-regime={t.regime}>
                  <Link href={`/token/${t.id}`} prefetch={false}>
                    <TokenLogo id={t.id} symbol={t.symbol} size={40} className={styles.logo} />
                    <span className={styles.ticker}>{t.symbol}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="container">
        <p className={styles.note}>
          Each token is placed by Solana&apos;s share of its DEX liquidity or of its 24h DEX
          volume, whichever is higher.
          <span className={styles.pileNote}> Bigger market caps sit lower in each pile.</span>
          {offZone.length > 0 &&
            ` ${offZone.map((t) => t.symbol).join(", ")} ${offZone.length === 1 ? "sits" : "sit"} past ${home} but ${offZone.length === 1 ? "counts as an outpost" : "count as outposts"} because Solana holders fell more than ${formatThresholdPct(Math.abs(thresholds.fadingHolderDrop))} in 90 days.`}
        </p>
      </div>
    </div>
  );
}

/** The key used where the field itself is not on the page. */
export function RegimeKey({
  rules,
}: {
  rules: { regime: Regime; text: string }[];
}) {
  return (
    <dl className={styles.key}>
      {rules.map(({ regime, text }) => (
        <div key={regime} data-regime={regime}>
          <dt>
            <RegimeMark regime={regime} size={16} />
            {formatRegime(regime)}
          </dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  );
}
