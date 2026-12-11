import type { Regime } from "@/lib/types";
import { formatRegime } from "@/lib/format";

/**
 * The mark fills up with presence: an empty ring, a half-full one, a full one. Solana-native
 * tokens get a solid ink dot because they are the comparison group, not a step on the scale.
 */
export function RegimeMark({ regime, size = 14 }: { regime: Regime; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" focusable="false">
      {regime === "ghost-bridge" && (
        <circle cx="7" cy="7" r="5.5" fill="none" stroke="var(--ink-3)" strokeWidth="1.6" />
      )}
      {regime === "outpost" && (
        <>
          <path d="M1.5 7a5.5 5.5 0 0 0 11 0z" fill="var(--home-ink)" />
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="var(--home-ink)" strokeWidth="1.6" />
        </>
      )}
      {regime === "moved-in" && <circle cx="7" cy="7" r="6.3" fill="var(--home-ink)" />}
      {regime === "solana-native" && <circle cx="7" cy="7" r="4" fill="var(--ink)" />}
      {regime === "insufficient-data" && (
        <path d="M3 7h8" stroke="var(--ink-3)" strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function RegimeLabel({ regime }: { regime: Regime }) {
  return (
    <span className="regime">
      <RegimeMark regime={regime} />
      {formatRegime(regime)}
    </span>
  );
}
