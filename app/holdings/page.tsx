import type { Metadata } from "next";
import { getIndex } from "@/lib/data";
import { HoldingsChecker } from "@/components/holdings/HoldingsChecker";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Your tokens",
  description:
    "Paste a Solana wallet address to see which of its tokens are in the ChainGravity study and whether each one is a ghost bridge.",
};

export default async function HoldingsPage() {
  const index = await getIndex();

  return (
    <div className={styles.page}>
      <div className="container">
        <div className={styles.inner}>
          <section aria-labelledby="holdings-heading">
            <h1 id="holdings-heading" className={styles.headline}>
              Which of your tokens made it to Solana?
            </h1>
            <p className={styles.lead}>
              Enter a wallet address and we match its token balances against the{" "}
              {index.tokens.length} multi-chain tokens in the study. Balances
              are read from Solana; nothing is signed or sent.
            </p>
          </section>

          <div className={styles.body}>
            <HoldingsChecker
              studySize={index.tokens.length}
              ghostMaxShare={index.thresholds.ghostMaxShare}
              movedInMinShare={index.thresholds.movedInMinShare}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
