import Link from "next/link";
import { getIndex } from "@/lib/data";
import {
  formatExactInt,
  formatShare,
  formatSignedPct,
  formatThresholdPct,
  formatUtcDateTime,
} from "@/lib/format";
import { Explorer } from "@/components/Explorer";
import { toHomeRow } from "@/components/home-rows";
import styles from "./page.module.css";

export default async function HomePage() {
  const index = await getIndex();
  const { headline, generatedAt, thresholds, tokens } = index;
  const n = headline.numbers;
  const ghostCutoff = formatThresholdPct(thresholds.ghostMaxShare);

  const largestGhost = tokens
    .filter((t) => t.group === "crypto" && t.regime === "ghost-bridge")
    .sort((a, b) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0))[0];

  const wraps = tokens.filter((t) => t.mint && !t.mint.error && t.mint.bridge.kind === "wormhole-portal");
  const matches = wraps.filter(
    (t) => t.mint?.bridge.kind === "wormhole-portal" && t.mint.bridge.matchesCoingecko === true
  );
  const mismatches = wraps.filter(
    (t) => t.mint?.bridge.kind === "wormhole-portal" && t.mint.bridge.matchesCoingecko === false
  );

  return (
    <>
      <div className={`container ${styles.hero}`}>
        <h1 className="num">
          <span>{n.studied} crypto tokens expanded to Solana.</span>{" "}
          <span>{n.ghostAt2pct} are barely there.</span>
        </h1>
        <div className={styles.intro}>
          <p className="num">
            We call those {n.ghostAt2pct} ghost bridges: Solana holds under {ghostCutoff} of their
            DEX liquidity and under {ghostCutoff} of their trading. The typical token keeps{" "}
            {n.medianSolLiquiditySharePct.toFixed(1)}% of its liquidity on Solana.
          </p>
          <p className={`${styles.date} num`}>Measured {formatUtcDateTime(generatedAt)}</p>
        </div>
      </div>

      <Explorer
        rows={tokens.map(toHomeRow)}
        thresholds={{
          ghostMaxShare: thresholds.ghostMaxShare,
          movedInMinShare: thresholds.movedInMinShare,
          fadingHolderDrop: thresholds.fadingHolderDrop,
        }}
      >
        <section className={`container ${styles.findings} num`} aria-label="What stands out">
          {largestGhost && (
            <div>
              <h2>Holders can arrive without liquidity</h2>
              <p>
                <Link href={`/token/${largestGhost.id}`}>{largestGhost.name}</Link> is the largest
                ghost bridge. It has {formatExactInt(largestGhost.solana.holders?.latest)} holders on
                Solana, {formatSignedPct(largestGhost.metrics.solHolderGrowth90d)} in 90 days, but
                only {formatShare(largestGhost.metrics.solLiquidityShare)} of its DEX liquidity.
              </p>
            </div>
          )}
          <div>
            <h2>The {ghostCutoff} line is our choice</h2>
            <p>
              Draw it at 1% and {n.ghostAt1pct} of {n.studied} tokens are ghost bridges. Draw it at
              5% and {n.ghostAt5pct} are. <Link href="/methods">How it works</Link> lists every rule
              and limit.
            </p>
          </div>
          <div>
            <h2>
              {mismatches.length === 1
                ? "One Wormhole token points elsewhere"
                : `${matches.length} of ${wraps.length} Wormhole tokens check out`}
            </h2>
            <p>
              We read each Solana mint&apos;s Wormhole record. {matches.length} of {wraps.length}{" "}
              name the same original contract as CoinGecko.
              {mismatches.map((t) => (
                <span key={t.id}>
                  {" "}
                  <Link href={`/token/${t.id}`}>{t.name}</Link> names a different one.
                </span>
              ))}
            </p>
          </div>
        </section>
      </Explorer>
    </>
  );
}
