import type { Regime } from "@/lib/types";

interface RegimeMarkProps {
  regime: Regime;
  size?: number;
}

/**
 * One small symbol per regime, reused by the strip legend, the leaderboard and the
 * token report so colour is never the only cue (ghosts are hollow and dashed).
 * The shapes live once in <RegimeSprite /> and are referenced here, which keeps the
 * leaderboard's HTML small.
 */
export function RegimeMark({ regime, size = 14 }: RegimeMarkProps) {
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
            r="5"
            fill="var(--paper)"
            stroke="var(--solana)"
            strokeWidth="1.75"
            strokeDasharray="2.4 2"
          />
        </symbol>
        <symbol id="regime-outpost" viewBox="0 0 14 14">
          <circle cx="7" cy="7" r="5" fill="var(--outpost)" stroke="var(--solana)" strokeWidth="1" />
        </symbol>
        <symbol id="regime-moved-in" viewBox="0 0 14 14">
          <circle cx="7" cy="7" r="5.5" fill="var(--solana)" />
        </symbol>
        <symbol id="regime-solana-native" viewBox="0 0 14 14">
          <circle cx="7" cy="7" r="5.5" fill="var(--paper)" stroke="var(--solana)" strokeWidth="1.75" />
          <circle cx="7" cy="7" r="2.2" fill="var(--solana)" />
        </symbol>
        <symbol id="regime-insufficient-data" viewBox="0 0 14 14">
          <circle cx="7" cy="7" r="5" fill="none" stroke="var(--other)" strokeWidth="1.25" />
          <line x1="4.4" y1="7" x2="9.6" y2="7" stroke="var(--other)" strokeWidth="1.25" />
        </symbol>
      </defs>
    </svg>
  );
}
