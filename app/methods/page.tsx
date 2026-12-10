import type { Metadata } from "next";
import Link from "next/link";
import { getIndex } from "@/lib/data";
import {
  formatExactInt,
  formatThresholdPct,
  formatUsd,
  plain,
  formatUtcDateTime,
} from "@/lib/format";
import { Attribution } from "@/components/Attribution";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Methodology",
  description:
    "How ChainGravity selects tokens, computes Solana liquidity, volume, and holder shares, verifies mints on Solana mainnet, and classifies regimes.",
};

const ENDPOINTS = [
  {
    endpoint: "/onchain/networks",
    purpose: "Maps CoinGecko asset platform identifiers to on-chain network slugs.",
  },
  {
    endpoint: "/coins/list?include_platform=true",
    purpose: "Retrieves multi-chain contract addresses for each candidate token.",
  },
  {
    endpoint: "/coins/markets",
    purpose: "Ranks top market-cap tokens and collects current USD price and market cap.",
  },
  {
    endpoint: "/coins/{id}",
    purpose: "Fetches CoinGecko primary platform, categories, and platform contract details.",
  },
  {
    endpoint: "/onchain/networks/{network}/tokens/{address}?include=top_pools",
    purpose: "Measures token-level DEX liquidity (total reserve in USD), 24h volume, and earliest top pool dates.",
  },
  {
    endpoint: "/holders_chart?days=max",
    purpose: "Fetches historical holder counts per chain to compute latest, 30-day, and 90-day changes.",
  },
  {
    endpoint: "/ohlcv/day",
    purpose: "Fetches daily top-pool USD volume history (up to 90 days) for daily share trends.",
  },
  {
    endpoint: "Solana RPC getAccountInfo",
    purpose: "Reads the mint supply, decimals and authorities, and finds the Wormhole wrapped-token record.",
  },
];

export default async function MethodsPage() {
  const index = await getIndex();
  const { thresholds, universe, calls, generatedAt } = index;

  const ghostPct = formatThresholdPct(thresholds.ghostMaxShare);
  const movedInPct = formatThresholdPct(thresholds.movedInMinShare);
  const fadingDropPct = formatThresholdPct(Math.abs(thresholds.fadingHolderDrop));

  return (
    <article className={`container ${styles.page}`}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <Link href="/">All findings</Link>
      </nav>

      <header className={styles.hero}>
        <h1>Methodology and limits</h1>
        <p className={styles.lead}>
          ChainGravity measures whether tokens that exist on Solana and other
          chains actually carry liquidity, trading, and holders on Solana, or
          sit on Solana as thinly traded bridges. All thresholds below are read
          directly from the active snapshot taken{" "}
          {formatUtcDateTime(generatedAt)}.
        </p>
      </header>

      <section aria-labelledby="universe-heading" className={styles.section}>
        <h2 id="universe-heading">Universe selection</h2>
        <p className={styles.bodyCopy}>
          A token enters the study when CoinGecko lists a Solana address for it
          and at least one address on another chain that GeckoTerminal covers.
          Candidates are ranked by market cap and the top{" "}
          <span className="tabular">{formatExactInt(thresholds.universeTopN)}</span>{" "}
          are checked. The Solana address must be a real token mint on Solana
          mainnet, and at least one other chain must hold{" "}
          <span className="tabular">{formatUsd(thresholds.minHomeLiquidityUsd)}</span>{" "}
          or more of the token&apos;s DEX liquidity.
        </p>

        <dl className={styles.defGrid}>
          <div className={styles.defRow}>
            <dt>Top market-cap window</dt>
            <dd className="tabular">Top {formatExactInt(thresholds.universeTopN)} tokens</dd>
          </div>
          <div className={styles.defRow}>
            <dt>Minimum non-Solana home liquidity</dt>
            <dd className="tabular">{formatUsd(thresholds.minHomeLiquidityUsd)}</dd>
          </div>
          <div className={styles.defRow}>
            <dt>Minimum side liquidity for holder and daily volume history</dt>
            <dd className="tabular">
              {formatUsd(thresholds.minSideLiquidityUsd)} (always fetched for Solana; up to 8 other chains)
            </dd>
          </div>
          <div className={styles.defRow}>
            <dt>Snapshot coverage</dt>
            <dd className="tabular">
              {formatExactInt(universe.included)} included from{" "}
              {formatExactInt(universe.candidates)} candidates (
              {formatExactInt(universe.excluded.length)} excluded)
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="metrics-heading" className={styles.section}>
        <h2 id="metrics-heading">Metric definitions</h2>
        <dl className={styles.defList}>
          <div className={styles.defItem}>
            <dt>Solana share of DEX liquidity</dt>
            <dd>
              Solana token-level DEX liquidity (the token&apos;s own reserve
              across its Solana pools) divided by the sum of token-level DEX
              liquidity across all chains with liquidity data.
            </dd>
          </div>
          <div className={styles.defItem}>
            <dt>Solana share of 24h volume</dt>
            <dd>
              Solana 24-hour token-level DEX volume divided by the sum of
              24-hour DEX volume across all chains with volume data.
            </dd>
          </div>
          <div className={styles.defItem}>
            <dt>Solana share of holders and 90-day holder change</dt>
            <dd>
              Solana holders divided by summed holders across the exact set of
              chains that have both a latest holder point and a point at or
              before 90 days ago. 90-day growth is computed as{" "}
              the latest count divided by the count 90 days ago, minus one.
              Holder series are downsampled to at most one point every 7 days.
            </dd>
          </div>
          <div className={styles.defItem}>
            <dt>30-day daily volume share</dt>
            <dd>
              Solana&apos;s share of summed daily top-pool USD volume over the
              most recent 30 days compared against the 30 days prior, restricted
              to chains with daily OHLCV history.
            </dd>
          </div>
          <div className={styles.defItem}>
            <dt>Solana supply value vs. bridged value</dt>
            <dd>
              Total SPL or Token-2022 supply on Solana multiplied by
              CoinGecko&apos;s USD price. This figure is labelled{" "}
              <strong>bridged value</strong> only when the Solana mint is a
              verified Wormhole Portal wrap; otherwise it is labelled Solana
              supply value.
            </dd>
          </div>
          <div className={styles.defItem}>
            <dt>Idle multiple</dt>
            <dd>
              Solana supply value divided by Solana DEX liquidity, expressing
              how many dollars of supply sit on Solana per dollar in Solana DEX
              pools. Omitted when Solana liquidity is zero.
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="regimes-heading" className={styles.section}>
        <h2 id="regimes-heading">Regime rules</h2>
        <p className={styles.statement}>
          Regime labels (ghost bridge, outpost, moved in) are ChainGravity&apos;s
          own definitions, not CoinGecko fields.
        </p>

        <dl className={styles.defList}>
          <div className={styles.defItem}>
            <dt>Ghost bridge</dt>
            <dd>
              A token that started on another chain where Solana holds strictly less than{" "}
              <strong className="tabular">{ghostPct}</strong> of tracked DEX
              liquidity. The home page also reports sensitivity counts at 1%,
              2%, and 5% so findings can be checked across cut-offs.
            </dd>
          </div>
          <div className={styles.defItem}>
            <dt>Outpost</dt>
            <dd>
              A token that started on another chain where Solana holds at least{" "}
              <strong className="tabular">{ghostPct}</strong> and less than{" "}
              <strong className="tabular">{movedInPct}</strong> of tracked DEX
              liquidity.
            </dd>
          </div>
          <div className={styles.defItem}>
            <dt>Moved in</dt>
            <dd>
              A token that started on another chain where Solana holds{" "}
              <strong className="tabular">{movedInPct}</strong> or more of
              tracked DEX liquidity.
            </dd>
          </div>
          <div className={styles.defItem}>
            <dt>Solana-native (control group)</dt>
            <dd>
              Tokens whose origin evidence points to Solana. Kept in a separate
              regime so readers can compare outward expansion against tokens
              bridging into Solana.
            </dd>
          </div>
          <div className={styles.defItem}>
            <dt>Insufficient data</dt>
            <dd>
              Assigned when Solana liquidity or total cross-chain liquidity
              cannot be measured from the snapshot.
            </dd>
          </div>
          <div className={styles.defItem}>
            <dt>Report flags</dt>
            <dd>
              <strong>Fading</strong> is set when Solana holders fell by more
              than <span className="tabular">{fadingDropPct}</span> over 90
              days. <strong>Origin disputed</strong> flags disagreement among
              origin signals on whether the token started on Solana.{" "}
              <strong>No Solana pools</strong> marks mints with no active DEX
              pool found.
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="origin-heading" className={styles.section}>
        <h2 id="origin-heading">Origin evidence ladder</h2>
        <p className={styles.bodyCopy}>
          Determining which chain a token started on is noisy, so ChainGravity
          ranks origin evidence in strict order and records when sources
          conflict:
        </p>
        <ol className={styles.orderedList}>
          <li>
            <strong>Wormhole-verified:</strong> the Solana mint has a Wormhole
            Token Bridge wrapped-token record naming the origin chain and the
            original token address.
          </li>
          <li>
            <strong>Per CoinGecko listing:</strong> the chain CoinGecko lists as the
            token&apos;s primary platform, used when no Wormhole record exists.
          </li>
          <li>
            <strong>Earliest pool:</strong> the chain whose top pool was created
            first.
          </li>
          <li>
            <strong>Unknown:</strong> assigned when none of the above provide a
            clear origin chain.
          </li>
        </ol>
      </section>

      <section aria-labelledby="onchain-heading" className={styles.section}>
        <h2 id="onchain-heading">Onchain Solana verification</h2>
        <p className={styles.bodyCopy}>
          Every included Solana mint is queried directly on Solana mainnet with
          a Solana RPC account read. ChainGravity decodes the SPL Token or
          Token-2022 mint for supply, decimals, mint authority and freeze
          authority, then looks up the Wormhole Token Bridge&apos;s wrapped-token
          record for that mint. When the record exists, the original contract
          address it names is compared with CoinGecko&apos;s listed contract on
          that chain, and the token page says whether they match. When no record
          exists, the mint is either a fixed supply (the mint authority is
          revoked) or still controlled by an issuer, and the token page names
          the program that owns the authority account when it is known.
        </p>
      </section>

      <section aria-labelledby="limits-heading" className={styles.section}>
        <h2 id="limits-heading">Limitations</h2>
        <ul className={styles.bulletList}>
          <li>
            <strong>Per-chain holder double-counting:</strong> holder counts are
            tracked per network. A single person holding the same token on
            Ethereum and Solana is counted once on each chain.
          </li>
          <li>
            <strong>Top-pool daily volume only:</strong> the daily volume share
            trend is computed from each chain&apos;s top-pool OHLCV series, not
            aggregate volume across every pool or centralized exchange.
          </li>
          <li>
            <strong>Bridge verification scope:</strong> only Wormhole Portal
            wraps are cryptographically verified as bridges onchain
            through Wormhole&apos;s wrapped-token records. Other cross-chain standards (such as native
            burn-and-mint, NTT, or LayerZero OFT) appear as issuer-controlled or
            fixed-supply mints.
          </li>
          <li>
            <strong>CoinGecko primary platform is not proof of origin:</strong>{" "}
            a token&apos;s listed primary platform reflects CoinGecko catalogue
            conventions and may differ from launch history; check the full
            origin evidence and earliest pool dates on each token report.
          </li>
        </ul>
      </section>

      <section aria-labelledby="run-heading" className={styles.section}>
        <h2 id="run-heading">Snapshot run and endpoints</h2>

        <dl className={styles.defGrid}>
          <div className={styles.defRow}>
            <dt>Snapshot timestamp</dt>
            <dd>{formatUtcDateTime(generatedAt)}</dd>
          </div>
          <div className={styles.defRow}>
            <dt>CoinGecko / GeckoTerminal requests</dt>
            <dd className="tabular">{formatExactInt(calls.coingecko)}</dd>
          </div>
          <div className={styles.defRow}>
            <dt>Solana RPC calls</dt>
            <dd className="tabular">{formatExactInt(calls.rpc)}</dd>
          </div>
          <div className={styles.defRow}>
            <dt>Failed requests recorded</dt>
            <dd className="tabular">{formatExactInt(calls.failed)}</dd>
          </div>
        </dl>

        <h3 className={styles.subHeading}>Endpoints queried</h3>
        <ul className={styles.endpointList}>
          {ENDPOINTS.map((item) => (
            <li key={item.endpoint} className={styles.endpointItem}>
              <span className={styles.endpointName}>{item.endpoint}</span>
              <span className={styles.endpointPurpose}>{item.purpose}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="excluded-heading" className={styles.section}>
        <h2 id="excluded-heading">
          Excluded candidates ({universe.excluded.length})
        </h2>
        {universe.excluded.length === 0 ? (
          <p className={styles.bodyCopy}>
            No candidate tokens were excluded in this snapshot.
          </p>
        ) : (
          <table className={styles.excludedTable}>
            <caption className="sr-only">
              Candidate tokens excluded from this snapshot and the reason for
              each exclusion
            </caption>
            <thead>
              <tr>
                <th scope="col">Symbol</th>
                <th scope="col">Identifier</th>
                <th scope="col">Reason excluded</th>
              </tr>
            </thead>
            <tbody>
              {universe.excluded.map((item) => (
                <tr key={item.id}>
                  <td data-label="Symbol" className={styles.excludedSymbol}>
                    {item.symbol}
                  </td>
                  <td data-label="Identifier" className={styles.excludedId}>
                    {item.id}
                  </td>
                  <td data-label="Reason">{plain(item.reason)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <Attribution kind="both" />
      </section>
    </article>
  );
}
