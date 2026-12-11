import type { Metadata } from "next";
import Link from "next/link";
import { getIndex } from "@/lib/data";
import {
  formatExactInt,
  formatRegimeRule,
  formatShare,
  formatThresholdPct,
  formatUtcDateTime,
  plain,
} from "@/lib/format";
import { formatThresholdUsd } from "@/lib/token-report";
import { Attribution } from "@/components/Attribution";
import { RegimeKey } from "@/components/PresenceField";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How ChainGravity selects tokens, computes Solana liquidity, volume, and holder shares, verifies mints on Solana mainnet, and classifies regimes.",
};

const ENDPOINTS = [
  {
    endpoint: "/onchain/networks",
    purpose:
      "Maps CoinGecko asset platform identifiers to on-chain network slugs.",
  },
  {
    endpoint: "/coins/list?include_platform=true",
    purpose:
      "Retrieves multi-chain contract addresses for each candidate token.",
  },
  {
    endpoint: "/coins/markets",
    purpose:
      "Ranks top market-cap tokens and collects current USD price and market cap.",
  },
  {
    endpoint: "/coins/{id}",
    purpose:
      "Fetches CoinGecko primary platform, categories, and platform contract details.",
  },
  {
    endpoint: "/onchain/networks/{network}/tokens/{address}?include=top_pools",
    purpose:
      "Measures token-level DEX liquidity (total reserve in USD), 24h volume, and earliest top pool dates.",
  },
  {
    endpoint: "/holders_chart?days=max",
    purpose:
      "Fetches historical holder counts per chain to compute latest, 30-day, and 90-day changes.",
  },
  {
    endpoint: "/ohlcv/day",
    purpose:
      "Fetches daily top-pool USD volume history (up to 90 days) for daily share trends.",
  },
  {
    endpoint: "Solana RPC getAccountInfo",
    purpose:
      "Reads the mint supply, decimals and authorities, and finds the Wormhole wrapped-token record.",
  },
];

export default async function MethodsPage() {
  const index = await getIndex();
  const { thresholds, universe, calls, generatedAt } = index;

  const volumeExample = index.tokens
    .filter(
      (
        t,
      ): t is typeof t & {
        metrics: typeof t.metrics & {
          solLiquidityShare: number;
          solVolumeShare24h: number;
        };
      } =>
        t.group === "crypto" &&
        t.regime === "moved-in" &&
        t.metrics.solLiquidityShare !== null &&
        t.metrics.solLiquidityShare < thresholds.movedInMinShare &&
        t.metrics.solVolumeShare24h !== null,
    )
    .sort(
      (a, b) => a.metrics.solLiquidityShare - b.metrics.solLiquidityShare,
    )[0];

  const fading = formatThresholdPct(Math.abs(thresholds.fadingHolderDrop));
  const count = (n: number) => <span className="num">{formatExactInt(n)}</span>;

  return (
    <article className={`container ${styles.page}`}>
      <header className={styles.head}>
        <h1>How it works</h1>
        <p>
          ChainGravity asks one question about each token that exists on Solana and on other chains:
          did a real market form on Solana, or is the token only listed there? Every number below
          comes from the snapshot taken on {formatUtcDateTime(generatedAt)}.
        </p>
      </header>

      <section aria-labelledby="verdicts-heading">
        <h2 id="verdicts-heading">The three verdicts</h2>
        <RegimeKey
          rules={(["ghost-bridge", "outpost", "moved-in"] as const).map((regime) => ({
            regime,
            text: formatRegimeRule(regime, thresholds),
          }))}
        />
        <div className={styles.prose}>
          <p>
            These labels and cutoffs are ours, not CoinGecko fields. Tokens that started on Solana
            are listed for comparison and left out of the headline. A token whose liquidity could not
            be measured gets no verdict. If there is no 90-day holder figure, the holder condition is
            skipped.
          </p>
          {volumeExample && (
            <p className="num">
              Volume counts as much as liquidity.{" "}
              <Link href={`/token/${volumeExample.id}`}>{volumeExample.name}</Link> keeps{" "}
              {formatShare(volumeExample.metrics.solLiquidityShare)} of its liquidity on Solana but{" "}
              {formatShare(volumeExample.metrics.solVolumeShare24h)} of its 24h volume, so it moved
              in.
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="tokens-heading">
        <h2 id="tokens-heading">Which tokens are in the study</h2>
        <div className={styles.prose}>
          <p>
            A token is a candidate when CoinGecko lists a Solana address for it and an address on at
            least one other chain that GeckoTerminal covers. We took the {count(thresholds.universeTopN)}{" "}
            largest candidates by market cap. {count(universe.included)} made it in and{" "}
            {count(universe.excluded.length)} did not.
          </p>
          <p>
            To get in, the Solana address must be a real token mint on mainnet, and the token must
            have at least {formatThresholdUsd(thresholds.minHomeLiquidityUsd)} of DEX liquidity on its home
            side: Solana for tokens that started there, any other chain for the rest.
          </p>
        </div>
      </section>

      <section aria-labelledby="numbers-heading">
        <h2 id="numbers-heading">What each number means</h2>
        <dl className={styles.terms}>
          <div>
            <dt>Liquidity share</dt>
            <dd>
              The token&apos;s own reserves in Solana pools, divided by its reserves in pools on every
              chain that reports them.
            </dd>
          </div>
          <div>
            <dt>24h volume share</dt>
            <dd>The same comparison for DEX volume over the last 24 hours.</dd>
          </div>
          <div>
            <dt>Holders, 90 days</dt>
            <dd>
              The latest holder count against the count 90 days earlier. Holder history is fetched for
              Solana and for up to 7 other chains with at least{" "}
              {formatThresholdUsd(thresholds.minSideLiquidityUsd)} of liquidity, and stored at one point per
              week.
            </dd>
          </div>
          <div>
            <dt>Daily share of trading</dt>
            <dd>
              Solana&apos;s part of each day&apos;s volume, counting only the biggest pool on each
              chain.
            </dd>
          </div>
          <div>
            <dt>Value of that supply</dt>
            <dd>
              All of the token that exists on Solana, at CoinGecko&apos;s price. We divide it by
              Solana liquidity to show how much sits idle for each dollar in pools.
            </dd>
          </div>
          <div>
            <dt>Notes on a report</dt>
            <dd>
              A report says so when Solana holders fell more than {fading} in 90 days, when the
              evidence disagrees on where a token started, or when Solana has no active pool.
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="chain-heading">
        <h2 id="chain-heading">What we read from Solana</h2>
        <div className={styles.prose}>
          <p>
            We read every Solana mint account directly from mainnet: supply, decimals, who can mint
            more and who can freeze accounts. Then we look for a Wormhole record for that mint. If
            there is one, it names the original contract, and we compare that with the contract
            CoinGecko lists.
          </p>
          <p>
            Each finished report is hashed, and the hash is written to Solana devnet. The button on a
            token page recomputes it in your browser. A match proves the report was not edited later.
            It does not prove the source data was right.
          </p>
        </div>
      </section>

      <section aria-labelledby="origin-heading">
        <h2 id="origin-heading">How we decide where a token started</h2>
        <ol className={styles.steps}>
          <li>The chain named in its Wormhole record, if it has one.</li>
          <li>Otherwise, the chain CoinGecko lists as its primary platform.</li>
          <li>Otherwise, the chain whose biggest pool opened first.</li>
          <li>If none of these exist, the origin is unknown.</li>
        </ol>
      </section>

      <section aria-labelledby="limits-heading">
        <h2 id="limits-heading">What this cannot tell you</h2>
        <ul className={styles.limits}>
          <li>
            <strong>One day of volume can flip a verdict.</strong> We use a single 24-hour window, so
            a thinly traded token can change label from one day to the next.
          </li>
          <li>
            <strong>Centralized exchanges are not counted.</strong> Only DEX pools are.
          </li>
          <li>
            <strong>One person can be two holders.</strong> Holders are counted per chain.
          </li>
          <li>
            <strong>Pool dates are not launch dates.</strong> They belong to each chain&apos;s current
            biggest pool, and some chains return no date.
          </li>
          <li>
            <strong>Only Wormhole tokens can be verified as bridged.</strong> Other bridge designs,
            such as burn-and-mint, NTT or LayerZero OFT, show up as tokens the issuer can mint or as
            fixed supply.
          </li>
          <li>
            <strong>CoinGecko&apos;s primary platform is not proof of origin.</strong> It reflects how
            CoinGecko lists a token. Check the pool dates on the report too.
          </li>
        </ul>
      </section>

      <section aria-labelledby="sources-heading">
        <h2 id="sources-heading">Where the data comes from</h2>
        <p className={styles.prose}>
          This snapshot took {count(calls.coingecko)} CoinGecko API calls and {count(calls.rpc)} Solana
          RPC calls. {calls.failed === 0 ? "None failed." : <>{count(calls.failed)} failed.</>}
        </p>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Endpoint</th>
              <th scope="col">What we use it for</th>
            </tr>
          </thead>
          <tbody>
            {ENDPOINTS.map((item) => (
              <tr key={item.endpoint}>
                <td>
                  <code>{item.endpoint}</code>
                </td>
                <td>{item.purpose}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Attribution kind="both" />
      </section>

      {universe.excluded.length > 0 && (
        <section aria-labelledby="excluded-heading">
          <h2 id="excluded-heading">Tokens we left out</h2>
          <details className={styles.excluded}>
            <summary>Show all {universe.excluded.length} and why</summary>
            <table className={`${styles.table} num`}>
              <thead>
                <tr>
                  <th scope="col">Token</th>
                  <th scope="col">Reason</th>
                </tr>
              </thead>
              <tbody>
                {universe.excluded.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.symbol}</strong> {item.id}
                    </td>
                    <td>{plain(item.reason)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
      )}
    </article>
  );
}
