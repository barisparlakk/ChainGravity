import type { Regime } from "@/lib/types";
import { formatRegime } from "@/lib/format";

interface RegimeMarkProps {
  regime: Regime;
  size?: number;
}

/**
 * Semantic status indicator reused across charts, filters, tables and token headers
 * so colour is never the only differentiator.
 */
export function RegimeMark({ regime, size = 12 }: RegimeMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      aria-hidden="true"
      focusable="false"
      className="regime-mark"
    >
      <use href={`#regime-${regime}`} />
    </svg>
  );
}

export function RegimeBadge({ regime }: { regime: Regime }) {
  return (
    <span className="regime-badge" data-regime={regime}>
      <RegimeMark regime={regime} size={10} />
      <span>{formatRegime(regime)}</span>
    </span>
  );
}

export function RegimeSprite() {
  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
      style={{ position: "absolute" }}
    >
      <defs>
        <symbol id="regime-ghost-bridge" viewBox="0 0 14 14">
          <circle
            cx="7"
            cy="7"
            r="4.8"
            fill="none"
            stroke="var(--ghost)"
            strokeWidth="1.8"
            strokeDasharray="2.4 1.8"
          />
        </symbol>
        <symbol id="regime-outpost" viewBox="0 0 14 14">
          <circle cx="7" cy="7" r="4.8" fill="var(--outpost)" />
        </symbol>
        <symbol id="regime-moved-in" viewBox="0 0 14 14">
          <circle cx="7" cy="7" r="5" fill="var(--moved-in)" />
        </symbol>
        <symbol id="regime-solana-native" viewBox="0 0 14 14">
          <circle
            cx="7"
            cy="7"
            r="5"
            fill="none"
            stroke="var(--native)"
            strokeWidth="1.75"
          />
          <circle cx="7" cy="7" r="2.2" fill="var(--native)" />
        </symbol>
        <symbol id="regime-insufficient-data" viewBox="0 0 14 14">
          <circle
            cx="7"
            cy="7"
            r="4.8"
            fill="none"
            stroke="var(--text-muted)"
            strokeWidth="1.3"
          />
          <line
            x1="4.4"
            y1="7"
            x2="9.6"
            y2="7"
            stroke="var(--text-muted)"
            strokeWidth="1.3"
          />
        </symbol>
      </defs>
    </svg>
  );
}
