import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getIndex, getToken } from "@/lib/data";
import type { ChainSide, SourceRef } from "@/lib/types";
import {
  formatAddress,
  formatCount,
  formatExactInt,
  formatFlag,
  formatGroup,
  formatGroupNoun,
  formatMultiple,
  formatPlatform,
  formatPrice,
  formatProgramName,
  formatRegimeRule,
  formatShare,
  formatSignedPct,
  formatSupply,
  formatUsd,
  formatUtcDate,
  formatUtcDateTime,
  formatVerdict,
  getSiteUrl,
  plain,
} from "@/lib/format";
import { presenceOf } from "@/lib/presence";
import {
  buildTableGapSummary,
  chainHolderGrowth90d,
  collectSources,
  describeMint,
  getChainRawGaps,
  isValidPoolDate,
} from "@/lib/token-report";
import { AnchorPanel } from "@/components/AnchorPanel";
import { Attribution } from "@/components/Attribution";
import { HolderCharts } from "@/components/HolderCharts";
import { PresenceStrip } from "@/components/PresenceStrip";
import { ShareBar } from "@/components/ShareBar";
import { ShareControls } from "@/components/ShareControls";
import { TokenLogo } from "@/components/TokenLogo";
import { VolumeShareChart } from "@/components/VolumeShareChart";
import styles from "./page.module.css";

interface PageProps {
  params: Promise<{ id: string }>;
}

const PROVIDERS: Record<SourceRef["provider"], string> = {
  coingecko: "CoinGecko",
  geckoterminal: "GeckoTerminal",
  "solana-rpc": "Solana RPC",
};

const CHAINS_SHOWN = 8;
const POOL_DATES_SHOWN = 6;

export async function generateStaticParams() {
  const index = await getIndex();
  return index.tokens.map((t) => ({ id: t.id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const report = await getToken(id);
  if (!report) return { title: "Token not found" };

  const { solLiquidityShare: liq, solVolumeShare24h: vol } = report.metrics;
  const shares =
    liq === null
      ? "Solana DEX liquidity could not be measured in this snapshot."
      : `Solana holds ${formatShare(liq)} of its DEX liquidity${
          vol === null ? "" : ` and ${formatShare(vol)} of its 24h DEX volume`
        }.`;
  const verdict = formatVerdict(report.regime);

  return {
    title: `Did ${report.symbol} move to Solana?`,
    description: `${report.name} (${report.symbol}): ${verdict} ${shares}`,
    openGraph: {
      title: `Did ${report.symbol} move to Solana? ${verdict}`,
      description: `${report.name} (${report.symbol}): ${shares}`,
    },
  };
}

function explorer(address: string) {
  return (
    <a
      href={`https://explorer.solana.com/address/${address}`}
      target="_blank"
      rel="noopener noreferrer"
      title={address}
    >
      <code>{formatAddress(address, 5, 5)}</code>
    </a>
  );
}

const sum = (values: (number | null)[]) => values.reduce<number>((total, v) => total + (v ?? 0), 0);

export default async function TokenReportPage({ params }: PageProps) {
  const { id } = await params;
  const report = await getToken(id);
  if (!report) notFound();

  const { thresholds, tokens } = await getIndex();
  const { solLiquidityShare: liqShare, solVolumeShare24h: volShare } = report.metrics;
  // The axis is about tokens that came from elsewhere, so Solana-native ones are not placed on it.
  const presence = report.regime === "solana-native" ? null : presenceOf(report.metrics);
  const peers = tokens
    .filter((t) => t.group === report.group && t.id !== report.id && t.regime !== "solana-native")
    .map((t) => presenceOf(t.metrics))
    .filter((p): p is number => p !== null);

  const allChains = [report.solana, ...report.others];
  const totalLiquidity = sum(allChains.map((c) => c.liquidityUsd));
  const totalVolume = sum(allChains.map((c) => c.volume24hUsd));
  const withLiquidity = report.others.filter((c) => (c.liquidityUsd ?? 0) > 0);
  const mainChains = [report.solana, ...withLiquidity.slice(0, CHAINS_SHOWN - 1)];
  const shown = new Set(mainChains.map((c) => c.network));
  const otherChains = allChains.filter((c) => !shown.has(c.network));
  const { footnotes, isHoisted } = buildTableGapSummary(allChains, thresholds.minSideLiquidityUsd);

  const chainNames = new Map(allChains.map((c) => [c.network, c.networkName]));
  const poolDates = Object.entries(report.origin.earliestPoolByNetwork)
    .filter((entry): entry is [string, string] => isValidPoolDate(entry[1]))
    .sort(([, a], [, b]) => a.localeCompare(b));
  const solanaPool = poolDates.find(([network]) => network === "solana");
  const firstPools = poolDates.slice(0, POOL_DATES_SHOWN);
  if (solanaPool && !firstPools.includes(solanaPool)) firstPools[firstPools.length - 1] = solanaPool;

  const mint = report.mint && !report.mint.error ? report.mint : null;
  const mintFinding = describeMint(report.mint);
  const sources = collectSources(report.solana, report.others);

  const head = (
    <thead>
      <tr>
        <th scope="col">Chain</th>
        <th scope="col">DEX liquidity</th>
        <th scope="col">24h DEX volume</th>
        <th scope="col">Holders</th>
        <th scope="col">90 days</th>
        <th scope="col">Biggest pool</th>
      </tr>
    </thead>
  );

  function money(label: string, usd: number | null, total: number, solana: boolean) {
    if (usd === null) {
      return (
        <td className={styles.money} data-label={label}>
          <span>—</span>
        </td>
      );
    }
    const share = total > 0 ? usd / total : null;
    return (
      <td className={styles.money} data-label={label}>
        <span className={styles.moneyRow}>
          <span>{formatUsd(usd)}</span>
          <span className={styles.share}>{formatShare(share)}</span>
        </span>
        <ShareBar share={share} solana={solana} />
      </td>
    );
  }

  function row(chain: ChainSide) {
    const growth = chainHolderGrowth90d(chain);
    const gaps = getChainRawGaps(chain).filter((reason) => !isHoisted(reason));
    return (
      <tr key={chain.network} data-solana={chain.isSolana || undefined}>
        <th scope="row">{chain.networkName}</th>
        {money("Liquidity", chain.liquidityUsd, totalLiquidity, chain.isSolana)}
        {money("24h volume", chain.volume24hUsd, totalVolume, chain.isSolana)}
        <td className={styles.right} data-label="Holders">
          {formatCount(chain.holders?.latest)}
        </td>
        <td
          className={styles.right}
          data-label="90 days"
          data-fall={(growth !== null && growth <= thresholds.fadingHolderDrop) || undefined}
        >
          {formatSignedPct(growth)}
        </td>
        <td className={styles.pool}>
          <a href={chain.geckoterminalUrl} target="_blank" rel="noopener noreferrer">
            {chain.topPool ? chain.topPool.name : "GeckoTerminal"}
          </a>
          {gaps.length > 0 && <small>{gaps.join(". ")}</small>}
        </td>
      </tr>
    );
  }

  return (
    <article>
      <header className={`container ${styles.head}`}>
        <div className={styles.asset}>
          <TokenLogo id={report.id} symbol={report.symbol} size={52} />
          <p className={styles.assetName}>
            <strong>{report.name}</strong> {report.symbol}
            <span className="num">
              {formatPrice(report.priceUsd)}, market cap {formatUsd(report.marketCapUsd)}
              {report.group !== "crypto" && `, ${formatGroup(report.group).toLowerCase()}`}
            </span>
          </p>
          <ShareControls
            tokenId={report.id}
            symbol={report.symbol}
            regime={report.regime}
            solLiquidityShare={liqShare}
            solVolumeShare24h={volShare}
            siteUrl={getSiteUrl()}
          />
        </div>

        <h1>
          <span>Did {report.symbol} move to Solana?</span> <span>{formatVerdict(report.regime)}</span>
        </h1>

        <div className={`${styles.verdict} num`}>
          <p className={styles.measure}>
            {liqShare === null
              ? `Solana's share of ${report.symbol}'s DEX liquidity could not be measured.`
              : `Solana holds ${formatShare(liqShare)} of ${report.symbol}'s DEX liquidity`}
            {liqShare !== null &&
              (volShare === null ? "." : ` and ${formatShare(volShare)} of its 24h DEX volume.`)}
          </p>
          <p>
            The rule: {formatRegimeRule(report.regime, thresholds)}
            {report.flags.map((flag) => ` ${formatFlag(flag, thresholds.fadingHolderDrop)}`)}
          </p>
        </div>
      </header>

      {presence === null ? (
        <p className={`container ${styles.measured}`}>Measured {formatUtcDateTime(report.generatedAt)}.</p>
      ) : (
        <>
          <PresenceStrip
            thresholds={thresholds}
            tokens={[{ id: report.id, symbol: report.symbol, presence }]}
            peers={peers}
          />
          <p className={`container ${styles.stripNote}`}>
            Placed by the higher of the two shares. The dots are the {peers.length} other{" "}
            {formatGroupNoun(report.group)} that expanded to Solana. Measured {formatUtcDateTime(report.generatedAt)}.
          </p>
        </>
      )}

      <section className={`container ${styles.section}`} aria-labelledby="chains-heading">
        <h2 id="chains-heading">Where {report.symbol} trades</h2>
        <div>
          <table className={`${styles.chains} num`}>
            {head}
            <tbody>{mainChains.map(row)}</tbody>
          </table>
          {otherChains.length > 0 && (
            <details className={styles.moreChains}>
              <summary>
                {otherChains.length} more {otherChains.length === 1 ? "chain" : "chains"}
              </summary>
              <table className={`${styles.chains} num`}>
                {head}
                <tbody>{otherChains.map(row)}</tbody>
              </table>
            </details>
          )}
        </div>
        <div className={styles.tableFoot}>
          <p>{footnotes.join(" ")}</p>
          <Attribution kind="both" />
        </div>
      </section>

      <section className={`container ${styles.section}`} aria-labelledby="holders-heading">
        <h2 id="holders-heading">Are holders following?</h2>
        <HolderCharts solana={report.solana} others={report.others} />
      </section>

      <section className={`container ${styles.section}`} aria-labelledby="volume-heading">
        <h2 id="volume-heading">Solana&apos;s share of trading, day by day</h2>
        <VolumeShareChart
          solana={report.solana}
          others={report.others}
          last30d={report.metrics.solVolumeShare30d}
          previous30d={report.metrics.solVolumeSharePrev30d}
          ghostMaxShare={thresholds.ghostMaxShare}
        />
      </section>

      <div className={`container ${styles.section} ${styles.evidence}`}>
        <section aria-labelledby="mint-heading">
          <h2 id="mint-heading">What the Solana mint says</h2>
          <p>
            <strong data-tone={mintFinding.tone}>{mintFinding.title}.</strong> {mintFinding.detail}
          </p>
          {mint && (
            <dl className="facts num">
              <div>
                <dt>Mint</dt>
                <dd>{explorer(mint.mint)}</dd>
              </div>
              <div>
                <dt>Supply on Solana</dt>
                <dd>{formatSupply(mint.supply)}</dd>
              </div>
              <div>
                <dt>Value of that supply</dt>
                <dd>
                  {formatUsd(report.metrics.solSupplyValueUsd)}
                  {report.metrics.idleMultiple !== null && (
                    <small>{formatMultiple(report.metrics.idleMultiple)} what sits in Solana pools</small>
                  )}
                </dd>
              </div>
              <div>
                <dt>Can mint more</dt>
                <dd>{mint.mintAuthority ? explorer(mint.mintAuthority) : "Nobody"}</dd>
              </div>
              <div>
                <dt>Can freeze accounts</dt>
                <dd>{mint.freezeAuthority ? explorer(mint.freezeAuthority) : "Nobody"}</dd>
              </div>
              {mint.bridge.kind === "wormhole-portal" && (
                <div>
                  <dt>Original contract</dt>
                  <dd title={mint.bridge.originAddress}>
                    <code>{formatAddress(mint.bridge.originAddress, 6, 5)}</code>
                    {mint.bridge.originChainName && <small>{mint.bridge.originChainName}</small>}
                  </dd>
                </div>
              )}
              <div>
                <dt>Read at slot</dt>
                <dd>
                  {formatExactInt(mint.slot)}
                  <small>{formatProgramName(mint.program)} program</small>
                </dd>
              </div>
            </dl>
          )}
        </section>

        <section aria-labelledby="origin-heading">
          <h2 id="origin-heading">Where it started</h2>
          <p>
            <strong>
              {report.origin.platform ? `${formatPlatform(report.origin.platform)}.` : "Unknown."}
            </strong>{" "}
            {plain(report.origin.detail)}.
            {report.origin.disputed && " Other evidence disagrees."}
          </p>
          {firstPools.length > 0 && (
            <>
              <dl className="facts num">
                {firstPools.map(([network, iso]) => (
                  <div key={network}>
                    <dt>{chainNames.get(network) ?? formatPlatform(network)}</dt>
                    <dd>{formatUtcDate(iso)}</dd>
                  </div>
                ))}
              </dl>
              <p className={styles.small}>
                The day each chain&apos;s current biggest pool opened, which can be later than the
                token&apos;s launch.
              </p>
            </>
          )}
        </section>

        <AnchorPanel coinId={report.id} />
      </div>

      <section className={`container ${styles.section}`}>
        <details className={styles.sources}>
          <summary>All {sources.length} requests behind this report</summary>
          <ul className="num">
            {sources.map((src, i) => (
              <li key={i}>
                <span>{PROVIDERS[src.provider]}</span>
                <code>{src.path}</code>
                <span>{formatUtcDateTime(src.fetchedAt)}</span>
              </li>
            ))}
          </ul>
        </details>
      </section>
    </article>
  );
}
