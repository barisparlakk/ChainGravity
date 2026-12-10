import Link from "next/link";
import { getIndex } from "@/lib/data";
import { formatGroup, formatThresholdPct, formatUtcDateTime } from "@/lib/format";
import { HomeExplorer } from "@/components/HomeExplorer";
import { toHomeRow } from "@/components/home-rows";
import type { Group } from "@/lib/types";
import styles from "./page.module.css";

const OTHER_GROUPS: Group[] = ["stablecoin", "tokenized-asset", "wrapped", "liquid-staking"];

export default async function HomePage() {
  const index = await getIndex();
  const { headline, generatedAt, thresholds } = index;

  // Only the fields the client components use are sent to the browser.
  const rows = index.tokens.map(toHomeRow);

  const ghost1 = headline.numbers.ghostAt1pct;
  const ghost2 = headline.numbers.ghostAt2pct;
  const ghost5 = headline.numbers.ghostAt5pct;
  const hasSensitivity =
    typeof ghost1 === "number" && typeof ghost2 === "number" && typeof ghost5 === "number";
  const studied = typeof headline.numbers.studied === "number" ? headline.numbers.studied : null;

  const presentGroups = new Set(rows.map((r) => r.group));
  const otherGroupNames = OTHER_GROUPS.filter((g) => presentGroups.has(g)).map((g) =>
    formatGroup(g).toLowerCase()
  );
  const otherGroupsText =
    otherGroupNames.length > 1
      ? `${otherGroupNames.slice(0, -1).join(", ")} and ${otherGroupNames[otherGroupNames.length - 1]}`
      : otherGroupNames[0];

  return (
    <div className={styles.page}>
      <section className={`container ${styles.hero}`} aria-labelledby="headline">
        <div className={styles.heroInner}>
          <h1 id="headline" className={styles.headline}>
            {headline.text}
          </h1>

          <div className={styles.metaBlock}>
            <p className={styles.metaLine}>
              Counted: crypto tokens that started on another chain.
              {otherGroupsText
                ? ` Stablecoins, tokenized assets, wrapped and liquid-staking tokens, and tokens born on Solana are in the table below.`
                : " Tokens born on Solana are in the table below."}
            </p>
            <p className={styles.metaLine}>
              Snapshot taken {formatUtcDateTime(generatedAt)}.
              {hasSensitivity && (
                <span className={`${styles.sensitivity} tabular`}>
                  {" "}
                  Ghost bridges at a 1% cut-off: {ghost1}, at 2%: {ghost2}, at 5%: {ghost5}.
                </span>
              )}
            </p>
          </div>
        </div>
      </section>

      <HomeExplorer
        rows={rows}
        ghostMaxShare={thresholds.ghostMaxShare}
        fadingHolderDrop={thresholds.fadingHolderDrop}
        headlineStudied={studied}
      />

      <section aria-labelledby="how-to-read-heading" className={`container ${styles.howToRead}`}>
        <h2 id="how-to-read-heading" className={styles.howHeading}>
          How to read this
        </h2>
        <p className={styles.howCopy}>
          Each row compares a token&apos;s Solana presence with every other chain where it has a
          mapped contract. A token is a ghost bridge when Solana holds less than{" "}
          {formatThresholdPct(thresholds.ghostMaxShare)} of its DEX liquidity, an outpost when
          Solana holds more than that but less than {formatThresholdPct(thresholds.movedInMinShare)},
          and moved in at {formatThresholdPct(thresholds.movedInMinShare)} or more. Tokens that
          started on Solana are shown as a control group. These labels are ChainGravity&apos;s own
          definitions, not CoinGecko fields.{" "}
          <Link href="/methods">Read the full method and its limits</Link>.
        </p>
      </section>
    </div>
  );
}
