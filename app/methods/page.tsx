import type { Metadata } from "next";
import Link from "next/link";
import { getIndex } from "@/lib/data";
import type { Regime } from "@/lib/types";
import {
  formatExactInt,
  formatRegimeRule,
  formatShare,
  formatThresholdPct,
  formatUsd,
  formatUtcDateTime,
  plain,
} from "@/lib/format";
import { Attribution } from "@/components/Attribution";
import { RegimeBadge } from "@/components/RegimeMark";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Methodology and data audit",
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

const ORIGIN_STEPS = [
  {
    step: 1,
    title: "Wormhole-verified",
    detail:
      "The Solana mint has a Wormhole Token Bridge wrapped-token record naming the origin chain and the original token address.",
  },
  {
    step: 2,
    title: "Per CoinGecko listing",
    detail:
      "The chain CoinGecko lists as the token's primary platform, used when no Wormhole record exists.",
  },
  {
    step: 3,
    title: "Earliest pool",
    detail: "The chain whose top pool was created first.",
  },
  {
    step: 4,
    title: "Unknown",
    detail:
      "Assigned when none of the above provide a clear origin chain.",
  },
];

const ONCHAIN_STEPS = [
  {
    step: 1,
    title: "Decode the mint account",
    detail:
      "Read the SPL Token or Token-2022 mint on Solana mainnet for supply, decimals, mint authority, and freeze authority.",
  },
  {
    step: 2,
    title: "Check the Wormhole wrapped-token record",
    detail:
      "Look up the Wormhole Token Bridge record for that mint. When it exists, compare the original contract address it names with CoinGecko's listed contract on that chain and report whether they match.",
  },
  {
    step: 3,
    title: "Identify mint control",
    detail:
      "When no Wormhole record exists, classify the mint as fixed supply if the mint authority is revoked, or issuer-controlled if not, naming the program that owns the authority account when known.",
  },
];

export default async function MethodsPage() {
  const index = await getIndex();
  const { thresholds, universe, calls, generatedAt } = index;

  const ghostPct = formatThresholdPct(thresholds.ghostMaxShare);
  const movedInPct = formatThresholdPct(thresholds.movedInMinShare);
  const fadingDropPct = formatThresholdPct(
    Math.abs(thresholds.fadingHolderDrop),
  );

  const regimes: {
    regime: Regime;
    rule: string;
    description: string;
  }[] = [
    {
      regime: "ghost-bridge",
      rule: `liquidity < ${ghostPct} AND volume < ${ghostPct}`,
      description: `${formatRegimeRule("ghost-bridge", thresholds)} The overview page also reports sensitivity counts at 1%, 2%, and 5%, applying each cutoff to both liquidity and 24h volume share.`,
    },
    {
      regime: "moved-in",
      rule: `(liquidity \u2265 ${movedInPct} OR volume \u2265 ${movedInPct}) AND 90d holders \u2265 \u2212${fadingDropPct}`,
      description: `${formatRegimeRule("moved-in", thresholds)} When there is no 90-day holder figure, the holder condition is skipped.`,
    },
    {
      regime: "outpost",
      rule: "neither of the above",
      description: formatRegimeRule("outpost", thresholds),
    },
    {
      regime: "solana-native",
      rule: "origin = Solana",
      description: formatRegimeRule("solana-native", thresholds),
    },
    {
      regime: "insufficient-data",
      rule: "liquidity not measurable",
      description: formatRegimeRule("insufficient-data", thresholds),
    },
  ];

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

  return (
    <article className={`container ${styles.page}`}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <Link href="/" className={styles.breadcrumbLink}>
          Overview
        </Link>
        <span className={styles.breadcrumbSep} aria-hidden="true">
          /
        </span>
        <span className={styles.breadcrumbCurrent} aria-current="page">
          Methodology
        </span>
      </nav>

      <header className={styles.header}>
        <div className={styles.headerMain}>
          <h1 className={styles.pageTitle}>Methodology and data audit</h1>
          <p className={styles.lead}>
            ChainGravity measures whether tokens that exist on Solana and other
            chains actually carry liquidity, trading, and holders on Solana, or
            sit on Solana as thinly traded bridges. Every threshold and call
            count below is read directly from the active snapshot.
          </p>
        </div>
        <div className={styles.snapshotChip}>
          <span className={styles.chipLabel}>Snapshot UTC</span>
          <span className="mono tabular">
            {formatUtcDateTime(generatedAt)}
          </span>
        </div>
      </header>

      <div className={styles.sections}>
        <section aria-labelledby="universe-heading" className={styles.card}>
          <div className={styles.cardHead}>
            <h2 id="universe-heading">Universe selection and thresholds</h2>
            <p className={styles.prose}>
              A token enters the study when CoinGecko lists a Solana address for
              it and at least one address on another chain that GeckoTerminal
              covers. Candidates are ranked by market cap and the top{" "}
              <span className="mono tabular">
                {formatExactInt(thresholds.universeTopN)}
              </span>{" "}
              are checked. The Solana address must be a real token mint on
              Solana mainnet, and at least one other chain must hold{" "}
              <span className="mono tabular">
                {formatUsd(thresholds.minHomeLiquidityUsd)}
              </span>{" "}
              or more of the token&apos;s DEX liquidity.
            </p>
          </div>

          <dl className={styles.paramGrid}>
            <div className={styles.paramCell}>
              <dt className={styles.paramLabel}>Market-cap window</dt>
              <dd className={`${styles.paramValue} tabular`}>
                Top {formatExactInt(thresholds.universeTopN)} by market cap
              </dd>
              <dd className={styles.paramSub}>
                Ranked from multi-chain CoinGecko candidates
              </dd>
            </div>
            <div className={styles.paramCell}>
              <dt className={styles.paramLabel}>Minimum home liquidity</dt>
              <dd className={`${styles.paramValue} tabular`}>
                {formatUsd(thresholds.minHomeLiquidityUsd)} home floor
              </dd>
              <dd className={styles.paramSub}>
                At least one non-Solana chain above cutoff
              </dd>
            </div>
            <div className={styles.paramCell}>
              <dt className={styles.paramLabel}>Holder and OHLCV cutoff</dt>
              <dd className={`${styles.paramValue} tabular`}>
                {formatUsd(thresholds.minSideLiquidityUsd)} history floor
              </dd>
              <dd className={styles.paramSub}>
                Always fetched for Solana; up to 8 other chains
              </dd>
            </div>
            <div className={styles.paramCell}>
              <dt className={styles.paramLabel}>Snapshot coverage</dt>
              <dd className={`${styles.paramValue} tabular`}>
                {formatExactInt(universe.included)} included /{" "}
                {formatExactInt(universe.excluded.length)} excluded
              </dd>
              <dd className={styles.paramSub}>
                From {formatExactInt(universe.candidates)} checked candidates
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="regimes-heading" className={styles.card}>
          <div className={styles.cardHead}>
            <h2 id="regimes-heading">Regime classification</h2>
            <p className={styles.prose}>
              Rules are checked in order: Solana-native, insufficient data,
              ghost bridge, moved in, then outpost.
            </p>
            <p className={styles.callout}>
              Regime labels (ghost bridge, outpost, moved in) are
              ChainGravity&apos;s own definitions, not CoinGecko fields.
            </p>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.regimeTable}>
              <caption className="sr-only">
                ChainGravity regime classification rules and thresholds
              </caption>
              <thead>
                <tr>
                  <th scope="col">Regime</th>
                  <th scope="col">Threshold rule</th>
                  <th scope="col">Definition</th>
                </tr>
              </thead>
              <tbody>
                {regimes.map((item) => (
                  <tr key={item.regime}>
                    <td className={styles.regimeCellBadge}>
                      <RegimeBadge regime={item.regime} />
                    </td>
                    <td className={styles.regimeCellRule}>
                      <code className={styles.ruleCode}>{item.rule}</code>
                    </td>
                    <td className={styles.regimeCellDesc}>
                      {item.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {volumeExample && (
            <p className={styles.exampleNote}>
              <strong>Why volume counts:</strong>{" "}
              <Link
                href={`/token/${volumeExample.id}`}
                className={styles.exampleLink}
              >
                {volumeExample.symbol}
              </Link>{" "}
              keeps{" "}
              <span className="mono tabular">
                {formatShare(volumeExample.metrics.solLiquidityShare)}
              </span>{" "}
              of its liquidity on Solana but{" "}
              <span className="mono tabular">
                {formatShare(volumeExample.metrics.solVolumeShare24h)}
              </span>{" "}
              of its 24h volume, so it is moved in, not{" "}
              {volumeExample.metrics.solLiquidityShare <
              thresholds.ghostMaxShare
                ? "a ghost bridge"
                : "an outpost"}
              .
            </p>
          )}

          <div className={styles.flagsBlock}>
            <h3 className={styles.subHeading}>Report flags</h3>
            <dl className={styles.flagGrid}>
              <div className={styles.flagItem}>
                <dt className={styles.flagTerm}>
                  <span>Fading</span>
                  <code className={styles.flagRule}>
                    90d drop &gt; {fadingDropPct}
                  </code>
                </dt>
                <dd className={styles.flagDesc}>
                  Set when Solana holders fell by more than{" "}
                  <span className="tabular">{fadingDropPct}</span> over 90 days.
                </dd>
              </div>
              <div className={styles.flagItem}>
                <dt className={styles.flagTerm}>
                  <span>Origin disputed</span>
                  <code className={styles.flagRule}>origin.disputed</code>
                </dt>
                <dd className={styles.flagDesc}>
                  Flags disagreement among origin signals on whether the token
                  started on Solana.
                </dd>
              </div>
              <div className={styles.flagItem}>
                <dt className={styles.flagTerm}>
                  <span>No Solana pools</span>
                  <code className={styles.flagRule}>topPool == null</code>
                </dt>
                <dd className={styles.flagDesc}>
                  Marks mints with no active DEX liquidity pool found on Solana.
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section aria-labelledby="metrics-heading" className={styles.card}>
          <div className={styles.cardHead}>
            <h2 id="metrics-heading">Metric definitions</h2>
            <p className={styles.prose}>
              All shares compare Solana against every tracked chain that reports
              the same metric for the token.
            </p>
          </div>

          <dl className={styles.metricList}>
            <div className={styles.metricRow}>
              <dt className={styles.metricTerm}>
                Solana share of DEX liquidity
              </dt>
              <dd className={styles.metricDesc}>
                Solana token-level DEX liquidity (the token&apos;s own reserve
                across its Solana pools) divided by the sum of token-level DEX
                liquidity across all chains with liquidity data.
              </dd>
            </div>
            <div className={styles.metricRow}>
              <dt className={styles.metricTerm}>Solana share of 24h volume</dt>
              <dd className={styles.metricDesc}>
                Solana 24-hour token-level DEX volume divided by the sum of
                24-hour DEX volume across all chains with volume data.
              </dd>
            </div>
            <div className={styles.metricRow}>
              <dt className={styles.metricTerm}>
                Solana share of holders and 90-day holder change
              </dt>
              <dd className={styles.metricDesc}>
                Solana holders divided by summed holders across the exact set of
                chains that have both a latest holder point and a point at or
                before 90 days ago. 90-day growth is computed as the latest
                count divided by the count 90 days ago, minus one. Holder series
                are downsampled to at most one point every 7 days.
              </dd>
            </div>
            <div className={styles.metricRow}>
              <dt className={styles.metricTerm}>30-day daily volume share</dt>
              <dd className={styles.metricDesc}>
                Solana&apos;s share of summed daily top-pool USD volume over the
                most recent 30 days compared against the 30 days prior,
                restricted to chains with daily OHLCV history.
              </dd>
            </div>
            <div className={styles.metricRow}>
              <dt className={styles.metricTerm}>
                Solana supply value vs. bridged value
              </dt>
              <dd className={styles.metricDesc}>
                Total SPL or Token-2022 supply on Solana multiplied by
                CoinGecko&apos;s USD price. This figure is labelled{" "}
                <strong>bridged value</strong> only when the Solana mint is a
                verified Wormhole Portal wrap; otherwise it is labelled Solana
                supply value.
              </dd>
            </div>
            <div className={styles.metricRow}>
              <dt className={styles.metricTerm}>Idle multiple</dt>
              <dd className={styles.metricDesc}>
                Solana supply value divided by Solana DEX liquidity, expressing
                how many dollars of supply sit on Solana per dollar in Solana
                DEX pools. Omitted when Solana liquidity is zero.
              </dd>
            </div>
          </dl>
        </section>

        <div className={styles.splitGrid}>
          <section aria-labelledby="origin-heading" className={styles.card}>
            <div className={styles.cardHead}>
              <h2 id="origin-heading">Origin evidence ladder</h2>
              <p className={styles.prose}>
                Determining which chain a token started on is noisy, so
                ChainGravity ranks origin evidence in strict priority order and
                records when sources conflict.
              </p>
            </div>

            <ol className={styles.stepList}>
              {ORIGIN_STEPS.map((item) => (
                <li key={item.step} className={styles.stepItem}>
                  <span className={`${styles.stepPill} mono`} aria-hidden="true">
                    {item.step}
                  </span>
                  <div className={styles.stepBody}>
                    <strong className={styles.stepTitle}>{item.title}</strong>
                    <p className={styles.stepDesc}>{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="onchain-heading" className={styles.card}>
            <div className={styles.cardHead}>
              <h2 id="onchain-heading">Onchain Solana verification</h2>
              <p className={styles.prose}>
                Every included Solana mint is queried directly on Solana mainnet
                with an RPC account read.
              </p>
            </div>

            <ol className={styles.stepList}>
              {ONCHAIN_STEPS.map((item) => (
                <li key={item.step} className={styles.stepItem}>
                  <span className={`${styles.stepPill} mono`} aria-hidden="true">
                    {item.step}
                  </span>
                  <div className={styles.stepBody}>
                    <strong className={styles.stepTitle}>{item.title}</strong>
                    <p className={styles.stepDesc}>{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section aria-labelledby="limits-heading" className={styles.card}>
          <div className={styles.cardHead}>
            <h2 id="limits-heading">Limitations</h2>
          </div>
          <ul className={styles.limitsList}>
            <li className={styles.limitItem}>
              <strong>Single-day volume:</strong> regimes use one 24-hour
              window, so a token with very thin trading can change regime from
              one day to the next.
            </li>
            <li className={styles.limitItem}>
              <strong>DEX only:</strong> centralized exchange order books are
              not counted.
            </li>
            <li className={styles.limitItem}>
              <strong>Earliest pool dates:</strong> are the creation date of
              each chain&apos;s current top pool, not the token&apos;s first
              pool ever; some chains return no date and are shown as Unknown.
            </li>
            <li className={styles.limitItem}>
              <strong>Per-chain holder double-counting:</strong> holder counts
              are tracked per network. A single person holding the same token on
              Ethereum and Solana is counted once on each chain.
            </li>
            <li className={styles.limitItem}>
              <strong>Top-pool daily volume only:</strong> the daily volume
              share trend is computed from each chain&apos;s top-pool OHLCV
              series, not aggregate volume across every pool or centralized
              exchange.
            </li>
            <li className={styles.limitItem}>
              <strong>Bridge verification scope:</strong> only Wormhole Portal
              wraps are cryptographically verified as bridges onchain through
              Wormhole&apos;s wrapped-token records. Other cross-chain standards
              (such as native burn-and-mint, NTT, or LayerZero OFT) appear as
              issuer-controlled or fixed-supply mints.
            </li>
            <li className={styles.limitItem}>
              <strong>
                CoinGecko primary platform is not proof of origin:
              </strong>{" "}
              a token&apos;s listed primary platform reflects CoinGecko
              catalogue conventions and may differ from launch history; check
              the full origin evidence and earliest pool dates on each token
              report.
            </li>
          </ul>
        </section>

        <section aria-labelledby="run-heading" className={styles.card}>
          <div className={styles.cardHead}>
            <h2 id="run-heading">API and RPC endpoints</h2>
            <p className={styles.prose}>
              Upstream calls recorded while generating the active snapshot on{" "}
              <span className="mono">{formatUtcDateTime(generatedAt)}</span>.
            </p>
          </div>

          <dl className={styles.callsGrid}>
            <div className={styles.callCell}>
              <dt className={styles.paramLabel}>CoinGecko calls</dt>
              <dd className={`${styles.callValue} mono tabular`}>
                {formatExactInt(calls.coingecko)}
              </dd>
            </div>
            <div className={styles.callCell}>
              <dt className={styles.paramLabel}>Solana RPC calls</dt>
              <dd className={`${styles.callValue} mono tabular`}>
                {formatExactInt(calls.rpc)}
              </dd>
            </div>
            <div className={styles.callCell}>
              <dt className={styles.paramLabel}>Failed</dt>
              <dd
                className={`${styles.callValue} mono tabular ${calls.failed > 0 ? styles.callDanger : styles.callSafe}`}
              >
                {formatExactInt(calls.failed)}
              </dd>
            </div>
          </dl>

          <div className={styles.tableWrap}>
            <table className={styles.endpointTable}>
              <caption className="sr-only">
                API and Solana RPC endpoints queried for the snapshot
              </caption>
              <thead>
                <tr>
                  <th scope="col">Endpoint</th>
                  <th scope="col">Purpose</th>
                </tr>
              </thead>
              <tbody>
                {ENDPOINTS.map((item) => (
                  <tr key={item.endpoint}>
                    <td className={styles.endpointCellPath}>
                      <code className={styles.endpointCode}>
                        {item.endpoint}
                      </code>
                    </td>
                    <td className={styles.endpointCellPurpose}>
                      {item.purpose}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="excluded-heading" className={styles.card}>
          {universe.excluded.length === 0 ? (
            <div className={styles.cardHead}>
              <h2 id="excluded-heading">Excluded candidates (0)</h2>
              <p className={styles.prose}>
                No candidate tokens were excluded in this snapshot.
              </p>
            </div>
          ) : (
            <details
              className={styles.excludedDetails}
              open={universe.excluded.length <= 10}
            >
              <summary className={styles.excludedSummary}>
                <span className={styles.excludedSummaryTitle}>
                  <h2 id="excluded-heading" className={styles.summaryHeading}>
                    Excluded candidates
                  </h2>
                  <span className={`${styles.countBadge} mono tabular`}>
                    {formatExactInt(universe.excluded.length)}
                  </span>
                </span>
                <span className={styles.summaryAction}>
                  <span className={styles.summaryToggleLabel}>
                    Inspect audit log
                  </span>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                    focusable="false"
                    className={styles.summaryChevron}
                  >
                    <path
                      d="M4 6l4 4 4-4"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              </summary>

              <div className={styles.excludedBody}>
                <p className={styles.prose}>
                  Candidates dropped during universe filtering along with the
                  exact exclusion reason recorded by the snapshot pipeline.
                </p>

                <div className={styles.tableWrap}>
                  <table className={styles.excludedTable}>
                    <caption className="sr-only">
                      Candidate tokens excluded from this snapshot and the
                      reason for each exclusion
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
                          <td
                            data-label="Symbol"
                            className={styles.excludedSymbol}
                          >
                            {item.symbol}
                          </td>
                          <td
                            data-label="Identifier"
                            className={`${styles.excludedId} mono`}
                          >
                            {item.id}
                          </td>
                          <td
                            data-label="Reason"
                            className={styles.excludedReason}
                          >
                            {plain(item.reason)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </details>
          )}
        </section>
      </div>

      <footer className={styles.attributionFooter}>
        <Attribution kind="both" />
      </footer>
    </article>
  );
}
