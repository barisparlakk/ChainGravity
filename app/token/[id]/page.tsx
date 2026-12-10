import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getIndex, getToken } from "@/lib/data";
import type { ChainSide, SolanaMintCheck, SourceRef } from "@/lib/types";
import {
  plain,
  formatAddress,
  formatCount,
  formatExactInt,
  formatFlag,
  formatGroup,
  formatMultiple,
  formatOriginEvidence,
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
} from "@/lib/format";
import { Attribution } from "@/components/Attribution";
import { AnchorPanel } from "@/components/AnchorPanel";
import { RegimeBadge } from "@/components/RegimeMark";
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

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const report = await getToken(id);
  if (!report) {
    return { title: "Token not found" };
  }
  const verdict = formatVerdict(report.regime);
  const liq =
    report.metrics.solLiquidityShare !== null &&
    report.metrics.solVolumeShare24h !== null
      ? `Solana holds ${formatShare(
          report.metrics.solLiquidityShare
        )} of its tracked DEX liquidity and ${formatShare(
          report.metrics.solVolumeShare24h
        )} of its 24h DEX volume.`
      : report.metrics.solLiquidityShare !== null
      ? `Solana holds ${formatShare(
          report.metrics.solLiquidityShare
        )} of its tracked DEX liquidity.`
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

function isValidPoolDate(iso: string | null): iso is string {
  if (!iso) return false;
  const ts = new Date(iso).getTime();
  return Number.isFinite(ts) && ts !== 0;
}

function formatThresholdUsd(usd: number): string {
  if (usd >= 1_000 && usd < 1_000_000 && usd % 1_000 === 0) {
    return `$${usd / 1_000}K`;
  }
  return formatUsd(usd);
}

function getChainRawGaps(chain: ChainSide): string[] {
  if (chain.gaps.length > 0) {
    return chain.gaps.map(plain);
  }
  const growth = chainHolderGrowth90d(chain);
  const hasAnyNull =
    chain.liquidityUsd === null ||
    chain.volume24hUsd === null ||
    chain.holders === null ||
    chain.holders.latest === null ||
    growth === null;
  return hasAnyNull ? ["History under 90d or not reported in snapshot"] : [];
}

const OUTSIDE_TOP_SIDES_RE =
  /^Holders and daily volume not fetched \(outside the \d+ chains with the most liquidity\)$/;
const BELOW_LIQ_FLOOR_RE =
  /^Holders and daily volume not fetched \(liquidity below /;
const NO_LIQ_MSG = "GeckoTerminal reports no liquidity figure for this token";
const NO_VOL_MSG = "GeckoTerminal reports no 24h volume for this token";
const NO_HOLDERS_MSG = "No holder history available";
const SHORT_HISTORY_MSG = "History under 90d or not reported in snapshot";

function buildTableGapSummary(
  chains: ChainSide[],
  minSideLiquidityUsd: number
): {
  footnotes: string[];
  isHoisted: (reason: string) => boolean;
} {
  const counts = new Map<string, number>();
  let outsideTopCount = 0;
  let belowFloorCount = 0;

  for (const chain of chains) {
    for (const reason of getChainRawGaps(chain)) {
      counts.set(reason, (counts.get(reason) ?? 0) + 1);
      if (OUTSIDE_TOP_SIDES_RE.test(reason)) outsideTopCount++;
      if (BELOW_LIQ_FLOOR_RE.test(reason)) belowFloorCount++;
    }
  }

  const hoistedExact = new Set<string>();
  const footnotes: string[] = [];
  let hoistFetchPolicy = false;

  if (outsideTopCount + belowFloorCount >= 2) {
    hoistFetchPolicy = true;
    const minLiqLabel = formatThresholdUsd(minSideLiquidityUsd);
    if (outsideTopCount > 0 && belowFloorCount > 0) {
      footnotes.push(
        `Holder and daily volume history is fetched only for the 8 chains with the most liquidity and at least ${minLiqLabel}.`
      );
    } else if (outsideTopCount > 0) {
      footnotes.push(
        "Holder and daily volume history is fetched only for the 8 chains with the most liquidity."
      );
    } else {
      footnotes.push(
        `Holder and daily volume history is fetched only for chains with at least ${minLiqLabel} in liquidity.`
      );
    }
  }

  const noLiqCount = counts.get(NO_LIQ_MSG) ?? 0;
  const noVolCount = counts.get(NO_VOL_MSG) ?? 0;
  if (noLiqCount >= 2 && noVolCount >= 2) {
    hoistedExact.add(NO_LIQ_MSG);
    hoistedExact.add(NO_VOL_MSG);
    footnotes.push(
      "Blank liquidity or 24h volume means none was reported by GeckoTerminal."
    );
  } else if (noLiqCount >= 2) {
    hoistedExact.add(NO_LIQ_MSG);
    footnotes.push("Blank liquidity means none was reported by GeckoTerminal.");
  } else if (noVolCount >= 2) {
    hoistedExact.add(NO_VOL_MSG);
    footnotes.push("Blank 24h volume means none was reported by GeckoTerminal.");
  }

  if ((counts.get(NO_HOLDERS_MSG) ?? 0) >= 2) {
    hoistedExact.add(NO_HOLDERS_MSG);
    footnotes.push(
      "Some chains returned no holder history from the source."
    );
  }

  if ((counts.get(SHORT_HISTORY_MSG) ?? 0) >= 2) {
    hoistedExact.add(SHORT_HISTORY_MSG);
    footnotes.push(
      "Blank 90d change means fewer than 90 days of holder history in this snapshot."
    );
  }

  for (const [reason, count] of counts.entries()) {
    if (count < 2) continue;
    if (hoistedExact.has(reason)) continue;
    if (
      hoistFetchPolicy &&
      (OUTSIDE_TOP_SIDES_RE.test(reason) || BELOW_LIQ_FLOOR_RE.test(reason))
    ) {
      continue;
    }
    hoistedExact.add(reason);
    footnotes.push(`${reason} (${count} chains).`);
  }

  return {
    footnotes,
    isHoisted: (reason: string) =>
      hoistedExact.has(reason) ||
      (hoistFetchPolicy &&
        (OUTSIDE_TOP_SIDES_RE.test(reason) || BELOW_LIQ_FLOOR_RE.test(reason))),
  };
}

interface MintCallout {
  tone: "verified" | "mismatch" | "warning" | "neutral";
  title: string;
  detail: string;
}

function getMintCallout(mint: SolanaMintCheck | null): MintCallout {
  if (!mint) {
    return {
      tone: "neutral",
      title: "Mint not inspected",
      detail: "No Solana mint account inspection was recorded in this snapshot.",
    };
  }
  if (mint.error) {
    return {
      tone: "mismatch",
      title: "Mint inspection failed",
      detail: mint.error,
    };
  }
  if (mint.bridge.kind === "wormhole-portal") {
    const chainName =
      mint.bridge.originChainName ??
      `Wormhole chain ${mint.bridge.originChainId}`;
    if (mint.bridge.matchesCoingecko === true) {
      return {
        tone: "verified",
        title: "Wormhole Portal verified",
        detail: `WrappedMeta origin matches CoinGecko's ${chainName} contract.`,
      };
    }
    if (mint.bridge.matchesCoingecko === false) {
      return {
        tone: "mismatch",
        title: "Contract mismatch",
        detail: `Wormhole WrappedMeta points to ${formatAddress(
          mint.bridge.originAddress,
          6,
          6
        )} on ${chainName}, which does not match CoinGecko's listed ${chainName} contract.`,
      };
    }
    return {
      tone: "warning",
      title: "Wormhole Portal wrap",
      detail: `Origin recorded on ${chainName}; CoinGecko lists no contract there to cross-check.`,
    };
  }
  if (mint.bridge.kind === "fixed-supply") {
    return {
      tone: "neutral",
      title: "Fixed supply",
      detail:
        "Mint authority is revoked. No additional supply can be minted on Solana.",
    };
  }
  const ownerLabel = mint.bridge.authorityOwnerLabel;
  if (!ownerLabel) {
    return {
      tone: "warning",
      title: "Mint authority active",
      detail:
        "The issuer can still mint more on Solana. Owner program not identified.",
    };
  }
  if (ownerLabel === "SPL Token") {
    return {
      tone: "warning",
      title: "Mint authority active",
      detail:
        "Mint authority is an SPL Token multisig account. More can be minted on Solana.",
    };
  }
  return {
    tone: "warning",
    title: "Mint authority active",
    detail: `Controlled by ${ownerLabel}. Additional tokens can be minted on Solana.`,
  };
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

  const chainNameByNetwork = new Map<string, string>(
    allChains.map((c) => [c.network, c.networkName])
  );
  const getNetworkLabel = (network: string) =>
    chainNameByNetwork.get(network) ?? formatPlatform(network);

  const earliestEntries = Object.entries(
    report.origin.earliestPoolByNetwork
  ).sort(([, a], [, b]) => {
    const normA = isValidPoolDate(a) ? a : null;
    const normB = isValidPoolDate(b) ? b : null;
    if (normA === null && normB === null) return 0;
    if (normA === null) return 1;
    if (normB === null) return -1;
    return normA.localeCompare(normB);
  });

  const isWormholeMint =
    report.mint !== null &&
    report.mint.error === null &&
    report.mint.bridge.kind === "wormhole-portal";

  const mintCallout = getMintCallout(report.mint);
  const solGrowth = report.metrics.solHolderGrowth90d;

  const hasLiquidity = (chain: ChainSide) =>
    chain.liquidityUsd !== null && chain.liquidityUsd > 0;
  const otherWithLiquidity = report.others.filter(hasLiquidity);
  const primaryOthersLimit = hasLiquidity(report.solana) ? 9 : 10;
  const primaryChains: ChainSide[] = [
    report.solana,
    ...otherWithLiquidity.slice(0, primaryOthersLimit),
  ];
  const primaryNetworkSet = new Set(primaryChains.map((c) => c.network));
  const extraChains = allChains.filter(
    (c) => !primaryNetworkSet.has(c.network)
  );

  const { footnotes: tableFootnotes, isHoisted: isHoistedGap } =
    buildTableGapSummary(allChains, thresholds.minSideLiquidityUsd);

  const solEntry = earliestEntries.find(([net]) => net === "solana");
  const primaryEarliest = earliestEntries.slice(0, 8);
  if (solEntry && !primaryEarliest.some(([net]) => net === "solana")) {
    primaryEarliest[primaryEarliest.length - 1] = solEntry;
  }
  const primaryEarliestKeys = new Set(primaryEarliest.map(([net]) => net));
  const extraEarliest = earliestEntries.filter(
    ([net]) => !primaryEarliestKeys.has(net)
  );

  function renderChainTableHead() {
    return (
      <thead>
        <tr>
          <th scope="col">Chain</th>
          <th scope="col" className={styles.numCol}>
            DEX liquidity
          </th>
          <th scope="col" className={styles.numCol}>
            24h volume
          </th>
          <th scope="col" className={styles.numCol}>
            Holders
          </th>
          <th scope="col" className={styles.numCol}>
            90d change
          </th>
          <th scope="col">Top pool / GeckoTerminal</th>
        </tr>
      </thead>
    );
  }

  function renderChainRow(chain: ChainSide) {
    const growth = chainHolderGrowth90d(chain);
    const inlineGaps = getChainRawGaps(chain).filter(
      (reason) => !isHoistedGap(reason)
    );

    return (
      <tr
        key={chain.network}
        className={chain.isSolana ? styles.solanaRow : undefined}
      >
        <td data-label="Chain" className={styles.chainCell}>
          <div className={styles.chainNameWrap}>
            <span
              className={
                chain.isSolana
                  ? styles.chainNameSolana
                  : styles.chainNameText
              }
            >
              {chain.networkName}
            </span>
            {chain.isSolana && <span className={styles.solTag}>SOL</span>}
          </div>
        </td>
        <td data-label="DEX liquidity" className={`${styles.numCol} tabular`}>
          {chain.liquidityUsd !== null ? (
            formatUsd(chain.liquidityUsd)
          ) : (
            <span className={styles.naVal}>—</span>
          )}
        </td>
        <td data-label="24h volume" className={`${styles.numCol} tabular`}>
          {chain.volume24hUsd !== null ? (
            formatUsd(chain.volume24hUsd)
          ) : (
            <span className={styles.naVal}>—</span>
          )}
        </td>
        <td data-label="Holders" className={`${styles.numCol} tabular`}>
          {chain.holders && chain.holders.latest !== null ? (
            formatCount(chain.holders.latest)
          ) : (
            <span className={styles.naVal}>—</span>
          )}
        </td>
        <td
          data-label="90d change"
          className={`${styles.numCol} tabular ${
            growth !== null && growth <= thresholds.fadingHolderDrop
              ? styles.negText
              : growth !== null && growth > 0.0005
              ? styles.posText
              : ""
          }`}
        >
          {growth !== null ? (
            formatSignedPct(growth)
          ) : (
            <span className={styles.naVal}>—</span>
          )}
        </td>
        <td data-label="Top pool / GeckoTerminal" className={styles.poolCell}>
          <a
            href={chain.geckoterminalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.poolLink}
          >
            {chain.topPool ? chain.topPool.name : "View on GeckoTerminal"}
          </a>
          {inlineGaps.length > 0 && (
            <span className={styles.gapNote}>{inlineGaps.join(" · ")}</span>
          )}
        </td>
      </tr>
    );
  }

  return (
    <article className={`container ${styles.page}`}>
      {/* Breadcrumb, Share Controls & Compact Asset Header */}
      <div className={styles.heroGroup}>
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          <Link href="/" className={styles.breadcrumbLink}>
            Overview
          </Link>
          <span className={styles.breadcrumbSep} aria-hidden="true">
            /
          </span>
          <span className={styles.breadcrumbCurrent} aria-current="page">
            {report.symbol}
          </span>
        </nav>

        <div className={styles.shareSlot}>
          <ShareControls
            tokenId={report.id}
            symbol={report.symbol}
            regime={report.regime}
            solLiquidityShare={report.metrics.solLiquidityShare}
            solVolumeShare24h={report.metrics.solVolumeShare24h}
            siteUrl={siteUrl}
          />
        </div>

        <header className={styles.headerPanel}>
          <div className={styles.headerTop}>
            <div className={styles.assetIdentity}>
              <TokenAvatar
                src={report.image}
                symbol={report.symbol}
                size={40}
              />
              <div className={styles.titleBlock}>
                <div className={styles.titleLine}>
                  <h1 className={styles.assetName}>
                    {report.name}{" "}
                    <span className={styles.ticker}>{report.symbol}</span>
                  </h1>
                </div>
                <div className={styles.pillRow}>
                  {report.marketCapRank !== null && (
                    <span className={`${styles.metaPill} tabular`}>
                      #{report.marketCapRank}
                    </span>
                  )}
                  <span className={styles.metaPill}>
                    {formatGroup(report.group)}
                  </span>
                  <RegimeBadge regime={report.regime} />
                </div>
              </div>
            </div>

            <div className={styles.priceBlock}>
              <span className={`${styles.priceValue} tabular`}>
                {formatPrice(report.priceUsd)}
              </span>
              <span className={`${styles.mcapValue} tabular`}>
                Market cap {formatUsd(report.marketCapUsd)}
              </span>
            </div>
          </div>

          {/* Verdict Banner Strip */}
          <div className={styles.verdictStrip} data-regime={report.regime}>
            <div className={styles.verdictHeadlineRow}>
              <span className={styles.verdictQuestion}>
                Did {report.symbol} move to Solana?
              </span>
              <strong className={styles.verdictText}>{verdict}</strong>
            </div>

            {report.regimeReasons.length > 0 && (
              <ul className={styles.reasonsList}>
                {report.regimeReasons.map((reason, idx) => (
                  <li key={idx} className={styles.reasonItem}>
                    {plain(reason)}
                  </li>
                ))}
              </ul>
            )}

            <p className={styles.verdictRule}>
              <span className={styles.verdictRuleLabel}>Rule:</span>{" "}
              {formatRegimeRule(report.regime, thresholds)}
            </p>

            {report.flags.length > 0 && (
              <ul className={styles.flagPills} aria-label="Report flags">
                {report.flags.map((flag) => (
                  <li key={flag} className={styles.flagPill}>
                    <span className={styles.flagDot} aria-hidden="true" />
                    <span>{formatFlag(flag, thresholds.fadingHolderDrop)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Compact Metadata Footer */}
          <div className={styles.headerFooter}>
            <div className={styles.metaItems}>
              <span>
                Started on{" "}
                <strong>{formatPlatform(report.origin.platform)}</strong> (
                {formatOriginEvidence(report.origin.evidence)})
              </span>
              <span className={styles.metaDivider} aria-hidden="true">
                |
              </span>
              <span className="tabular">
                Chains compared:{" "}
                <strong>{report.metrics.chainsCompared}</strong>
              </span>
              <span className={styles.metaDivider} aria-hidden="true">
                |
              </span>
              <span>
                Snapshot:{" "}
                <strong className="tabular">
                  {formatUtcDateTime(report.generatedAt)}
                </strong>
              </span>
            </div>
            <Attribution kind="market" className={styles.compactAttribution} />
          </div>
        </header>
      </div>

      {/* 4-Column Terminal KPI Row */}
      <section aria-label="Key Solana metrics" className={styles.kpiRow}>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Solana DEX liquidity</span>
          <strong className={`${styles.kpiValue} tabular`}>
            {formatUsd(report.solana.liquidityUsd)}
          </strong>
          <span
            className={`${styles.kpiSub} ${
              report.regime === "ghost-bridge"
                ? styles.subWarn
                : report.regime === "moved-in"
                ? styles.subSolana
                : styles.subNeutral
            } tabular`}
          >
            {formatShare(report.metrics.solLiquidityShare)} of total
          </span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Solana 24h volume</span>
          <strong className={`${styles.kpiValue} tabular`}>
            {formatUsd(report.solana.volume24hUsd)}
          </strong>
          <span
            className={`${styles.kpiSub} ${
              report.metrics.solVolumeShare24h !== null &&
              report.metrics.solVolumeShare24h < thresholds.ghostMaxShare
                ? styles.subWarn
                : report.metrics.solVolumeShare24h !== null &&
                  report.metrics.solVolumeShare24h >= thresholds.movedInMinShare
                ? styles.subSolana
                : styles.subNeutral
            } tabular`}
          >
            {formatShare(report.metrics.solVolumeShare24h)} of total
          </span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Solana holders</span>
          <strong className={`${styles.kpiValue} tabular`}>
            {formatCount(report.solana.holders?.latest)}
          </strong>
          <span
            className={`${styles.kpiSub} ${
              solGrowth !== null && solGrowth > 0.0005
                ? styles.subSolana
                : solGrowth !== null && solGrowth < -0.0005
                ? styles.subWarn
                : styles.subNeutral
            } tabular`}
          >
            {formatSignedPct(solGrowth)} (90d)
          </span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>
            {isWormholeMint ? "Wormhole bridged value" : "Solana supply value"}
          </span>
          <strong className={`${styles.kpiValue} tabular`}>
            {formatUsd(report.metrics.solSupplyValueUsd)}
          </strong>
          <span className={`${styles.kpiSub} ${styles.subNeutral} tabular`}>
            Idle multiple: {formatMultiple(report.metrics.idleMultiple)}
          </span>
        </div>
      </section>

      {/* 2-Column Main Analytics Grid */}
      <div className={styles.mainGrid}>
        {/* Left Column: Analytics & Charts */}
        <div className={styles.leftCol}>
          {/* 1. Cross-Chain Distribution */}
          <section
            aria-labelledby="tug-bars-heading"
            className={styles.panel}
          >
            <div className={styles.panelHead}>
              <h2 id="tug-bars-heading" className={styles.panelTitle}>
                Where liquidity, volume &amp; holders sit across chains
              </h2>
              <p className={styles.panelLead}>
                Solana sits at the left edge of each bar in Solana green,
                compared against the top four other chains and any remaining
                networks.
              </p>
            </div>
            <TugBars solana={report.solana} others={report.others} />
            <Attribution kind="onchain" className={styles.panelAttribution} />
          </section>

          {/* 2. Daily Solana Share of Top-Pool Volume */}
          <section
            aria-labelledby="volume-share-heading"
            className={styles.panel}
          >
            <div className={styles.panelHead}>
              <h2 id="volume-share-heading" className={styles.panelTitle}>
                Solana share of top-pool volume, daily
              </h2>
              <p className={styles.panelLead}>
                Each chain&apos;s single biggest pool only, so this can differ a
                lot from the 24h share of all pools above.
              </p>
            </div>
            <VolumeShareChart
              solana={report.solana}
              others={report.others}
              solVolumeShare30d={report.metrics.solVolumeShare30d}
              solVolumeSharePrev30d={report.metrics.solVolumeSharePrev30d}
            />
            <Attribution kind="onchain" className={styles.panelAttribution} />
          </section>

          {/* 3. Holder Trajectory */}
          <section aria-labelledby="holders-heading" className={styles.panel}>
            <div className={styles.panelHead}>
              <h2 id="holders-heading" className={styles.panelTitle}>
                Holder trajectory
              </h2>
              <p className={styles.panelLead}>
                Solana alongside up to three comparator chains with holder
                history. The 90-day mark is highlighted on each series.
              </p>
            </div>
            <HoldersSmallMultiples
              solana={report.solana}
              others={report.others}
            />
          </section>
        </div>

        {/* Right Column: On-Chain Verification Sidebar (L2Beat Style) */}
        <aside className={styles.rightCol} aria-label="On-chain verification">
          {/* 1. Solana Mint & Bridge Audit Card */}
          <section
            aria-labelledby="onchain-heading"
            className={styles.sideCard}
          >
            <h2 id="onchain-heading" className={styles.sideTitle}>
              Solana mint &amp; bridge audit
            </h2>

            <div
              className={`${styles.callout} ${
                mintCallout.tone === "verified"
                  ? styles.calloutVerified
                  : mintCallout.tone === "mismatch"
                  ? styles.calloutMismatch
                  : mintCallout.tone === "warning"
                  ? styles.calloutWarning
                  : styles.calloutNeutral
              }`}
            >
              <strong className={styles.calloutTitle}>
                {mintCallout.title}
              </strong>
              <p className={styles.calloutDetail}>{mintCallout.detail}</p>
            </div>

            {report.mint && !report.mint.error && (
              <>
                <dl className={styles.kvList}>
                  <div className={styles.kvRow}>
                    <dt>Mint address</dt>
                    <dd className={styles.monoVal}>
                      <a
                        href={`https://explorer.solana.com/address/${report.mint.mint}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={report.mint.mint}
                        aria-label={`Inspect Solana mint ${report.mint.mint} on Solana Explorer`}
                      >
                        {formatAddress(report.mint.mint, 6, 6)}
                      </a>
                    </dd>
                  </div>

                  <div className={styles.kvRow}>
                    <dt>Program</dt>
                    <dd className={styles.monoVal}>
                      {formatProgramName(report.mint.program)}
                    </dd>
                  </div>

                  <div className={styles.kvRow}>
                    <dt>Solana supply</dt>
                    <dd className={`${styles.monoVal} tabular`}>
                      {formatSupply(report.mint.supply)}{" "}
                      <span className={styles.mutedInline}>
                        ({report.mint.decimals}{" "}
                        {report.mint.decimals === 1 ? "decimal" : "decimals"})
                      </span>
                    </dd>
                  </div>

                  <div className={styles.kvRow}>
                    <dt>Mint authority</dt>
                    <dd className={styles.monoVal}>
                      {report.mint.mintAuthority ? (
                        <span className={styles.authorityStack}>
                          <a
                            href={`https://explorer.solana.com/address/${report.mint.mintAuthority}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={report.mint.mintAuthority}
                          >
                            {formatAddress(report.mint.mintAuthority, 6, 6)}
                          </a>
                          {report.mint.bridge.kind === "authority" &&
                            report.mint.bridge.authorityOwnerLabel && (
                              <span className={styles.ownerBadge}>
                                {report.mint.bridge.authorityOwnerLabel}
                              </span>
                            )}
                        </span>
                      ) : (
                        <span className={styles.revokedTag}>Revoked</span>
                      )}
                    </dd>
                  </div>

                  <div className={styles.kvRow}>
                    <dt>Freeze authority</dt>
                    <dd className={styles.monoVal}>
                      {report.mint.freezeAuthority ? (
                        <a
                          href={`https://explorer.solana.com/address/${report.mint.freezeAuthority}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={report.mint.freezeAuthority}
                        >
                          {formatAddress(report.mint.freezeAuthority, 6, 6)}
                        </a>
                      ) : (
                        <span className={styles.revokedTag}>Revoked</span>
                      )}
                    </dd>
                  </div>

                  {report.mint.bridge.kind === "wormhole-portal" && (
                    <div className={styles.kvRow}>
                      <dt>Origin contract</dt>
                      <dd
                        className={`${styles.monoVal} ${
                          report.mint.bridge.matchesCoingecko === false
                            ? styles.mismatchVal
                            : ""
                        }`}
                        title={report.mint.bridge.originAddress}
                      >
                        {formatAddress(report.mint.bridge.originAddress, 6, 6)}
                        {report.mint.bridge.originChainName && (
                          <span className={styles.mutedInline}>
                            {" "}
                            ({report.mint.bridge.originChainName})
                          </span>
                        )}
                      </dd>
                    </div>
                  )}

                  <div className={styles.kvRow}>
                    <dt>Checked at</dt>
                    <dd className={`${styles.monoVal} tabular`}>
                      Slot {formatExactInt(report.mint.slot)}
                      <span className={styles.subDate}>
                        {formatUtcDateTime(report.mint.checkedAt)}
                      </span>
                    </dd>
                  </div>
                </dl>
              </>
            )}
          </section>

          {/* 2. Origin Evidence Card */}
          <section
            aria-labelledby="origin-heading"
            className={styles.sideCard}
          >
            <div className={styles.sideHeadRow}>
              <h2 id="origin-heading" className={styles.sideTitle}>
                Origin evidence
              </h2>
              <span className={styles.evidenceBadge}>
                {formatOriginEvidence(report.origin.evidence)}
              </span>
            </div>

            <dl className={styles.kvList}>
              <div className={styles.kvRow}>
                <dt>Likely origin</dt>
                <dd>
                  <strong>{formatPlatform(report.origin.platform)}</strong>
                  {report.origin.disputed && (
                    <span className={styles.disputedBadge}>Disputed</span>
                  )}
                </dd>
              </div>
              <div className={styles.kvRow}>
                <dt>CoinGecko primary</dt>
                <dd>{formatPlatform(report.primaryPlatform)}</dd>
              </div>
            </dl>

            <p className={styles.originDetail}>{plain(report.origin.detail)}</p>

            {earliestEntries.length > 0 && (
              <div className={styles.earliestBlock}>
                <h3 className={styles.subHeading}>Earliest top pool by chain</h3>
                <ul className={styles.earliestList}>
                  {primaryEarliest.map(([network, iso]) => (
                    <li key={network} className={styles.earliestItem}>
                      <span
                        className={
                          network === "solana"
                            ? styles.earliestSol
                            : styles.earliestNet
                        }
                      >
                        {getNetworkLabel(network)}
                      </span>
                      <span className={`${styles.earliestDate} tabular`}>
                        {iso ? formatUtcDate(iso) : "None recorded"}
                      </span>
                    </li>
                  ))}
                </ul>
                {extraEarliest.length > 0 && (
                  <details className={styles.moreEarliestDetails}>
                    <summary className={styles.moreEarliestSummary}>
                      Show {extraEarliest.length} more{" "}
                      {extraEarliest.length === 1 ? "chain" : "chains"}
                    </summary>
                    <ul className={styles.earliestList}>
                      {extraEarliest.map(([network, iso]) => (
                        <li key={network} className={styles.earliestItem}>
                          <span className={styles.earliestNet}>
                            {getNetworkLabel(network)}
                          </span>
                          <span className={`${styles.earliestDate} tabular`}>
                            {iso ? formatUtcDate(iso) : "None recorded"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                <p className={styles.earliestNote}>
                  Creation date of each chain&apos;s current top pool, not the
                  token&apos;s launch date.
                </p>
              </div>
            )}
          </section>

          {/* 3. Devnet Fingerprint Card */}
          <AnchorPanel coinId={report.id} />
        </aside>
      </div>

      {/* Full-Width Chain-by-Chain Breakdown Table */}
      <section
        aria-labelledby="chains-heading"
        className={`${styles.panel} ${styles.fullWidthPanel}`}
      >
        <div className={styles.panelHead}>
          <h2 id="chains-heading" className={styles.panelTitle}>
            Chain-by-chain breakdown
          </h2>
          <p className={styles.panelLead}>
            Every chain with a mapped contract for {report.symbol}. Missing
            figures include the recorded reason.
          </p>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.chainsTable}>
            <caption className="sr-only">
              Per-chain DEX liquidity, 24h volume, latest holders, 90-day holder
              change, and top pool links for {report.name}
            </caption>
            {renderChainTableHead()}
            <tbody>{primaryChains.map(renderChainRow)}</tbody>
          </table>
        </div>

        {extraChains.length > 0 && (
          <details className={styles.moreChainsDetails}>
            <summary className={styles.moreChainsSummary}>
              Show {extraChains.length} more{" "}
              {extraChains.length === 1 ? "chain" : "chains"}
            </summary>
            <div className={styles.tableWrap}>
              <table className={styles.chainsTable}>
                {renderChainTableHead()}
                <tbody>{extraChains.map(renderChainRow)}</tbody>
              </table>
            </div>
          </details>
        )}

        {tableFootnotes.length > 0 && (
          <ul className={styles.tableFootnotes} aria-label="Table notes">
            {tableFootnotes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        )}

        <Attribution kind="onchain" className={styles.panelAttribution} />
      </section>

      {/* Sources & Audit Trail (Collapsible) */}
      <section aria-labelledby="sources-heading" className={styles.auditSection}>
        <details className={styles.sourcesDetails}>
          <summary className={styles.sourcesSummary}>
            <span id="sources-heading" className={styles.sourcesTitle}>
              Sources &amp; audit trail
            </span>
            <span className={`${styles.sourcesCount} tabular`}>
              {allSources.length} upstream{" "}
              {allSources.length === 1 ? "request" : "requests"}
            </span>
          </summary>

          <div className={styles.sourcesBody}>
            {allSources.length > 0 ? (
              <ul className={styles.sourcesList}>
                {allSources.map((src, idx) => (
                  <li key={idx} className={styles.sourceItem}>
                    <span className={styles.sourceProvider}>
                      {formatProvider(src.provider)}
                    </span>
                    <code className={styles.sourcePath}>{src.path}</code>
                    <span className={`${styles.sourceTime} tabular`}>
                      {formatUtcDateTime(src.fetchedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.emptyAudit}>
                No individual upstream source references were attached to this
                token report.
              </p>
            )}
          </div>
        </details>
      </section>
    </article>
  );
}
