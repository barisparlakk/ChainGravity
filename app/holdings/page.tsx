import type { Metadata } from "next";
import Link from "next/link";
import { getIndex } from "@/lib/data";
import { formatExactInt, formatUtcDateTime } from "@/lib/format";
import { HoldingsChecker } from "@/components/holdings/HoldingsChecker";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Wallet exposure check",
  description:
    "Paste a Solana wallet address to see which of its tokens are in the ChainGravity study and whether each one is a ghost bridge.",
};

export default async function HoldingsPage() {
  const index = await getIndex();

  return (
    <div className={styles.page}>
      <div className="container">
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          <Link href="/" className={styles.breadcrumbLink}>
            Overview
          </Link>
          <span className={styles.breadcrumbSep} aria-hidden="true">
            /
          </span>
          <span className={styles.breadcrumbCurrent} aria-current="page">
            Your wallet
          </span>
        </nav>

        <header className={styles.header}>
          <div className={styles.headerMain}>
            <h1 id="holdings-heading" className={styles.pageTitle}>
              Wallet exposure check
            </h1>
            <p className={styles.subtitle}>
              Read-only Solana mainnet check against{" "}
              <span className="tabular">
                {formatExactInt(index.tokens.length)}
              </span>{" "}
              multi-chain study tokens. Inspect balances for ghost bridge
              exposure without signing a transaction.
            </p>
          </div>
          <div className={styles.snapshotChip}>
            <span className={styles.chipLabel}>Snapshot</span>
            <span className="mono tabular">
              {formatUtcDateTime(index.generatedAt)}
            </span>
          </div>
        </header>

        <div className={styles.body}>
          <HoldingsChecker
            studySize={index.tokens.length}
            thresholds={{
              ghostMaxShare: index.thresholds.ghostMaxShare,
              movedInMinShare: index.thresholds.movedInMinShare,
              fadingHolderDrop: index.thresholds.fadingHolderDrop,
            }}
            counts={index.counts}
          />
        </div>
      </div>
    </div>
  );
}
