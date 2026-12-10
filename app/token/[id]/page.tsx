import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getIndex, getToken } from "@/lib/data";
import type { ChainSide, SourceRef } from "@/lib/types";
import {
  plain,
  formatBridgeSentence,
  formatCount,
  formatExactInt,
  formatFlag,
  formatGroup,
  formatMultiple,
  formatOriginEvidence,
  formatPlatform,
  formatPrice,
  formatProgramName,
  formatRegime,
  formatShare,
  formatSignedPct,
  formatSupply,
  formatUsd,
  formatUtcDate,
  formatUtcDateTime,
  formatVerdict,
  getSiteUrl,
} from "@/lib/format";
import { Attribution } from "@/components/Attribution";
import { RegimeMark } from "@/components/RegimeMark";
import { TokenAvatar } from "@/components/TokenAvatar";
import { ShareControls } from "@/components/ShareControls";
import { TugBars } from "@/components/TugBars";
import { HoldersSmallMultiples } from "@/components/HoldersSmallMultiples";
import { VolumeShareChart } from "@/components/VolumeShareChart";
import styles from "./page.module.css";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateStaticParams() {
  const index = await getIndex();
  return index.tokens.map((t) => ({ id: t.id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const report = await getToken(id);
  if (!report) {
    return { title: "Token not found" };
  }
  const verdict = formatVerdict(report.regime);
  const liq =
    report.metrics.solLiquidityShare !== null
      ? `Solana holds ${formatShare(report.metrics.solLiquidityShare)} of its tracked DEX liquidity.`
      : "Solana DEX liquidity could not be measured in this snapshot.";

  return {
    title: `Did ${report.symbol} move to Solana?`,
    description: `${report.name} (${report.symbol}): ${verdict} ${liq}`,
    openGraph: {
      title: `Did ${report.symbol} move to Solana? ${verdict}`,
      description: `${report.name} (${report.symbol}): ${liq}`,
    },
  };
}

function formatProvider(provider: SourceRef["provider"]): string {
  switch (provider) {
    case "coingecko":
      return "CoinGecko";
    case "geckoterminal":
      return "GeckoTerminal";
    case "solana-rpc":
      return "Solana RPC";
  }
}

function collectSources(solana: ChainSide, others: ChainSide[]): SourceRef[] {
  const seen = new Set<string>();
  const list: SourceRef[] = [];
  for (const chain of [solana, ...others]) {
    for (const ref of chain.sources) {
      const key = `${ref.provider}|${ref.path}|${ref.fetchedAt}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(ref);
      }
    }
  }
  return list;
}

function chainHolderGrowth90d(chain: ChainSide): number | null {
  if (
    !chain.holders ||
    chain.holders.latest === null ||
    chain.holders.d90 === null ||
    chain.holders.d90 <= 0
  ) {
    return null;
  }
  return chain.holders.latest / chain.holders.d90 - 1;
}

export default async function TokenReportPage({ params }: PageProps) {
  const { id } = await params;
  const report = await getToken(id);
  if (!report) {
    notFound();
  }

  const { thresholds } = await getIndex();
  const allChains = [report.solana, ...report.others];
  const allSources = collectSources(report.solana, report.others);
  const verdict = formatVerdict(report.regime);
  const siteUrl = getSiteUrl();

  const earliestEntries = Object.entries(
    report.origin.earliestPoolByNetwork
  ).sort(([, a], [, b]) => {
    if (a === null && b === null) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    return a.localeCompare(b);
  });

  const isWormholeMint =
    report.mint !== null &&
    report.mint.error === null &&
    report.mint.bridge.kind === "wormhole-portal";

  return (
    <article className={`container ${styles.page}`}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <Link href="/">All findings</Link>
      </nav>

      {/* Verdict hero */}
      <header className={styles.hero}>
        <p className={styles.question}>
          Did {report.symbol} move to Solana?
        </p>

        <h1 className={styles.verdict}>{verdict}</h1>

        <div className={styles.identityRow}>
          <div className={styles.tokenIdentity}>
            <TokenAvatar src={report.image} symbol={report.symbol} size={36} />
            <div>
              <span className={styles.tokenName}>{report.name}</span>
              <span className={styles.tokenMeta}>
                {report.symbol}, {formatGroup(report.group)}
                {report.marketCapRank !== null
                  ? `, rank #${report.marketCapRank}`
                  : ""}
              </span>
            </div>
          </div>

          <div className={styles.regimeStatus}>
            <RegimeMark regime={report.regime} size={16} />
            <span>{formatRegime(report.regime)}</span>
          </div>
        </div>

        <dl className={styles.quickFacts}>
          <div className={styles.factItem}>
            <dt>Solana DEX liquidity share</dt>
            <dd className="tabular">
              {formatShare(report.metrics.solLiquidityShare)}
            </dd>
          </div>
          <div className={styles.factItem}>
            <dt>Solana 24h volume share</dt>
            <dd className="tabular">
              {formatShare(report.metrics.solVolumeShare24h)}
            </dd>
          </div>
          <div className={styles.factItem}>
            <dt>Market cap</dt>
            <dd className="tabular">{formatUsd(report.marketCapUsd)}</dd>
          </div>
          <div className={styles.factItem}>
            <dt>Price</dt>
            <dd className="tabular">{formatPrice(report.priceUsd)}</dd>
          </div>
          <div className={styles.factItem}>
            <dt>Chains compared</dt>
            <dd className="tabular">{report.metrics.chainsCompared}</dd>
          </div>
          <div className={styles.factItem}>
            <dt>Snapshot taken</dt>
            <dd>{formatUtcDateTime(report.generatedAt)}</dd>
          </div>
        </dl>

        {report.regimeReasons.length > 0 && (
          <div className={styles.reasonsBlock}>
            {report.regimeReasons.map((reason, idx) => (
              <p key={idx} className={styles.reasonSentence}>
                {plain(reason)}
              </p>
            ))}
          </div>
        )}

        {report.flags.length > 0 && (
          <ul className={styles.flagList} aria-label="Report flags">
            {report.flags.map((flag) => (
              <li key={flag} className={styles.flagItem}>
                {formatFlag(flag, thresholds.fadingHolderDrop)}
              </li>
            ))}
          </ul>
        )}

        <ShareControls
          tokenId={report.id}
          symbol={report.symbol}
          regime={report.regime}
          solLiquidityShare={report.metrics.solLiquidityShare}
          solVolumeShare24h={report.metrics.solVolumeShare24h}
          siteUrl={siteUrl}
        />

        <Attribution kind="market" />
      </header>

      {/* Tug bars */}
      <section
        aria-labelledby="tug-bars-heading"
        className={styles.section}
      >
        <div className={styles.sectionHead}>
          <h2 id="tug-bars-heading">Where the weight sits across chains</h2>
          <p className={styles.sectionLead}>
            Solana sits at the left edge of each bar in ultramarine, compared
            against the top four other chains and any remaining networks.
          </p>
        </div>

        <TugBars solana={report.solana} others={report.others} />
        <Attribution kind="onchain" />
      </section>

      {/* Holders over time */}
      <section
        aria-labelledby="holders-heading"
        className={styles.section}
      >
        <div className={styles.sectionHead}>
          <h2 id="holders-heading">Holders over time</h2>
          <p className={styles.sectionLead}>
            Solana alongside up to three other chains with holder history. The
            90-day mark is highlighted on each series.
          </p>
        </div>

        <HoldersSmallMultiples solana={report.solana} others={report.others} />
      </section>

      {/* Volume share over time */}
      <section
        aria-labelledby="volume-share-heading"
        className={styles.section}
      >
        <div className={styles.sectionHead}>
          <h2 id="volume-share-heading">Solana&apos;s share of daily volume</h2>
          <p className={styles.sectionLead}>
            Solana&apos;s daily percentage of summed top-pool trading volume
            across all chains with OHLCV history.
          </p>
        </div>

        <VolumeShareChart
          solana={report.solana}
          others={report.others}
          solVolumeShare30d={report.metrics.solVolumeShare30d}
          solVolumeSharePrev30d={report.metrics.solVolumeSharePrev30d}
        />
        <Attribution kind="onchain" />
      </section>

      {/* Verified on Solana mainnet */}
      <section
        aria-labelledby="onchain-heading"
        className={styles.section}
      >
        <div className={styles.sectionHead}>
          <h2 id="onchain-heading">Verified on Solana mainnet</h2>
          <p className={styles.sectionLead}>
            Read straight from Solana mainnet{" "}
            and Wormhole&apos;s wrapped-token record. Addresses below are exact.
          </p>
        </div>

        {!report.mint ? (
          <p className={styles.mutedCopy}>
            No Solana mint inspection was recorded in this snapshot.
          </p>
        ) : report.mint.error ? (
          <p className={styles.warningCopy}>
            Onchain mint inspection failed: {report.mint.error}
          </p>
        ) : (
          <dl className={styles.specList}>
            <div className={styles.specRow}>
              <dt>Mint address</dt>
              <dd className={styles.wrapValue}>
                <a
                  href={`https://explorer.solana.com/address/${report.mint.mint}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {report.mint.mint}
                </a>
              </dd>
            </div>

            <div className={styles.specRow}>
              <dt>Token program</dt>
              <dd>{formatProgramName(report.mint.program)}</dd>
            </div>

            <div className={styles.specRow}>
              <dt>Solana supply</dt>
              <dd className="tabular">
                {formatSupply(report.mint.supply)} ({report.mint.decimals}{" "}
                decimals)
              </dd>
            </div>

            <div className={styles.specRow}>
              <dt>Mint authority</dt>
              <dd className={styles.wrapValue}>
                {report.mint.mintAuthority ? (
                  <a
                    href={`https://explorer.solana.com/address/${report.mint.mintAuthority}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {report.mint.mintAuthority}
                  </a>
                ) : (
                  "Revoked (none)"
                )}
              </dd>
            </div>

            <div className={styles.specRow}>
              <dt>Freeze authority</dt>
              <dd className={styles.wrapValue}>
                {report.mint.freezeAuthority ? (
                  <a
                    href={`https://explorer.solana.com/address/${report.mint.freezeAuthority}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {report.mint.freezeAuthority}
                  </a>
                ) : (
                  "None"
                )}
              </dd>
            </div>

            {report.mint.bridge.kind === "authority" && (
              <div className={styles.specRow}>
                <dt>Mint authority owner</dt>
                <dd className={styles.wrapValue}>
                  {report.mint.bridge.authorityOwnerLabel ? (
                    <>{report.mint.bridge.authorityOwnerLabel}</>
                  ) : (
                    "No owner program found for this account"
                  )}
                  {report.mint.bridge.authorityOwnerProgram && (
                    <>
                      {" "}
                      <span className={styles.mutedInline}>
                        {report.mint.bridge.authorityOwnerProgram}
                      </span>
                    </>
                  )}
                </dd>
              </div>
            )}

            {report.mint.bridge.kind === "wormhole-portal" && (
              <div className={styles.specRow}>
                <dt>Original token address</dt>
                <dd className={styles.wrapValue}>
                  {report.mint.bridge.originAddress}
                </dd>
              </div>
            )}

            <div className={styles.specRow}>
              <dt>Bridge check</dt>
              <dd>{formatBridgeSentence(report.mint.bridge)}</dd>
            </div>

            <div className={styles.specRow}>
              <dt>
                {isWormholeMint
                  ? "Bridged value on Solana"
                  : "Solana supply value"}
              </dt>
              <dd className="tabular">
                {report.mint.supplyValueUsd !== null ? (
                  <>
                    {formatUsd(report.mint.supplyValueUsd)}
                    {report.metrics.idleMultiple !== null
                      ? ` (${formatMultiple(
                          report.metrics.idleMultiple
                        )} Solana DEX liquidity)`
                      : ""}
                  </>
                ) : (
                  "Unavailable (USD price missing in snapshot)"
                )}
              </dd>
            </div>

            <div className={styles.specRow}>
              <dt>Checked at</dt>
              <dd className="tabular">
                Slot {formatExactInt(report.mint.slot)} on{" "}
                {formatUtcDateTime(report.mint.checkedAt)}
              </dd>
            </div>
          </dl>
        )}
      </section>

      {/* Origin */}
      <section
        aria-labelledby="origin-heading"
        className={styles.section}
      >
        <div className={styles.sectionHead}>
          <h2 id="origin-heading">Origin evidence</h2>
        </div>

        <dl className={styles.specList}>
          <div className={styles.specRow}>
            <dt>Likely origin chain</dt>
            <dd>
              <strong>{formatPlatform(report.origin.platform)}</strong>{" "}
              <span className={styles.mutedInline}>
                ({formatOriginEvidence(report.origin.evidence)})
              </span>
            </dd>
          </div>
          <div className={styles.specRow}>
            <dt>Evidence detail</dt>
            <dd>{plain(report.origin.detail)}</dd>
          </div>
          <div className={styles.specRow}>
            <dt>CoinGecko primary platform</dt>
            <dd>
              {formatPlatform(report.primaryPlatform)}{" "}
              <span className={styles.mutedInline}>
                (catalogue field, not standalone proof of origin)
              </span>
            </dd>
          </div>
        </dl>

        {earliestEntries.length > 0 && (
          <div className={styles.earliestBlock}>
            <h3 className={styles.subHeading}>Earliest recorded top pool by network</h3>
            <ul className={styles.earliestList}>
              {earliestEntries.map(([network, iso]) => (
                <li key={network} className={styles.earliestItem}>
                  <span className={styles.earliestNet}>
                    {formatPlatform(network)}
                  </span>
                  <span className={`${styles.earliestDate} tabular`}>
                    {iso ? formatUtcDate(iso) : "No top pool date recorded"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* All chains table */}
      <section
        aria-labelledby="chains-heading"
        className={styles.section}
      >
        <div className={styles.sectionHead}>
          <h2 id="chains-heading">All tracked chains</h2>
          <p className={styles.sectionLead}>
            Every chain with a mapped address for {report.symbol}. Missing
            values are never shown without the recorded reason.
          </p>
        </div>

        <table className={styles.chainsTable}>
          <caption className="sr-only">
            Per-chain DEX liquidity, 24h volume, latest holders, 90-day holder
            change, and data gaps for {report.name}
          </caption>
          <thead>
            <tr>
              <th scope="col">Network</th>
              <th scope="col" className={styles.numCol}>
                DEX liquidity
              </th>
              <th scope="col" className={styles.numCol}>
                24h volume
              </th>
              <th scope="col" className={styles.numCol}>
                Holders (latest)
              </th>
              <th scope="col" className={styles.numCol}>
                90d change
              </th>
              <th scope="col">Gaps and notes</th>
            </tr>
          </thead>
          <tbody>
            {allChains.map((chain) => {
              const growth = chainHolderGrowth90d(chain);
              const hasAnyNull =
                chain.liquidityUsd === null ||
                chain.volume24hUsd === null ||
                chain.holders === null ||
                chain.holders.latest === null ||
                growth === null;

              const gapSummary =
                chain.gaps.length > 0
                  ? chain.gaps
                  : hasAnyNull
                  ? ["Not reported or history shorter than 90 days in snapshot"]
                  : [];

              return (
                <tr
                  key={chain.network}
                  className={chain.isSolana ? styles.solanaRow : undefined}
                >
                  <td data-label="Network" className={styles.networkCell}>
                    <a
                      href={chain.geckoterminalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.chainLink}
                    >
                      {chain.networkName}
                    </a>
                    {chain.topPool && (
                      <span className={styles.poolSub}>
                        Top pool: {chain.topPool.name}
                      </span>
                    )}
                  </td>
                  <td
                    data-label="DEX liquidity"
                    className={`${styles.numCol} tabular`}
                  >
                    {chain.liquidityUsd !== null
                      ? formatUsd(chain.liquidityUsd)
                      : "Unavailable"}
                  </td>
                  <td
                    data-label="24h volume"
                    className={`${styles.numCol} tabular`}
                  >
                    {chain.volume24hUsd !== null
                      ? formatUsd(chain.volume24hUsd)
                      : "Unavailable"}
                  </td>
                  <td
                    data-label="Holders (latest)"
                    className={`${styles.numCol} tabular`}
                  >
                    {chain.holders && chain.holders.latest !== null
                      ? formatCount(chain.holders.latest)
                      : "Unavailable"}
                  </td>
                  <td
                    data-label="90d change"
                    className={`${styles.numCol} tabular ${
                      growth !== null && growth <= thresholds.fadingHolderDrop
                        ? styles.warningText
                        : ""
                    }`}
                  >
                    {growth !== null ? formatSignedPct(growth) : "Unavailable"}
                  </td>
                  <td data-label="Gaps and notes" className={styles.gapsCell}>
                    {gapSummary.length > 0 ? (
                      <ul className={styles.gapList}>
                        {gapSummary.map((gap, idx) => (
                          <li key={idx}>{plain(gap)}</li>
                        ))}
                      </ul>
                    ) : (
                      <span className={styles.mutedInline}>Complete</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <Attribution kind="onchain" />
      </section>

      {/* Sources & report fingerprint */}
      <section
        aria-labelledby="sources-heading"
        className={styles.section}
      >
        <div className={styles.sectionHead}>
          <h2 id="sources-heading">Sources and verification</h2>
        </div>

        <details className={styles.sourcesDetails}>
          <summary className={styles.sourcesSummary}>
            Upstream requests recorded for this report ({allSources.length})
          </summary>
          {allSources.length > 0 ? (
            <ul className={styles.sourcesList}>
              {allSources.map((src, idx) => (
                <li key={idx} className={styles.sourceItem}>
                  <span className={styles.sourceProvider}>{formatProvider(src.provider)}</span>
                  <span className={styles.sourcePath}>{src.path}</span>
                  <span className={`${styles.sourceTime} tabular`}>
                    {formatUtcDateTime(src.fetchedAt)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.mutedCopy}>
              No individual upstream source references were attached to this
              token report.
            </p>
          )}
        </details>

        <div className={styles.fingerprintRow}>
          <span className={styles.fingerprintLabel}>
            Report fingerprint (sha256)
          </span>
          <span className={`${styles.fingerprintHash} tabular`}>
            {report.reportHash}
          </span>
        </div>
      </section>
    </article>
  );
}
