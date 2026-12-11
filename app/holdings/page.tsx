import type { Metadata } from "next";
import { getIndex } from "@/lib/data";
import { formatRegimeRule } from "@/lib/format";
import { presenceOf } from "@/lib/presence";
import { HoldingsChecker } from "@/components/holdings/HoldingsChecker";
import { RegimeKey } from "@/components/PresenceField";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Check a wallet",
  description:
    "Paste a Solana wallet address to see which of its tokens really live on Solana and which are ghost bridges.",
};

export default async function HoldingsPage() {
  const index = await getIndex();
  const thresholds = {
    ghostMaxShare: index.thresholds.ghostMaxShare,
    movedInMinShare: index.thresholds.movedInMinShare,
    fadingHolderDrop: index.thresholds.fadingHolderDrop,
  };

  return (
    <>
      <div className={`container ${styles.head}`}>
        <h1>Is your wallet holding ghosts?</h1>
        <p>
          Paste a Solana address to see which of its tokens have a real market on Solana. We compare
          it with the {index.tokens.length} tokens in the study.
        </p>
      </div>
      <HoldingsChecker
        studySize={index.tokens.length}
        thresholds={thresholds}
        presence={Object.fromEntries(index.tokens.map((t) => [t.id, presenceOf(t.metrics)]))}
      >
        <RegimeKey
          rules={(["ghost-bridge", "outpost", "moved-in"] as const).map((regime) => ({
            regime,
            text: formatRegimeRule(regime, thresholds),
          }))}
        />
      </HoldingsChecker>
    </>
  );
}
