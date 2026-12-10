import { getAnchors, getRawReport } from "@/lib/anchor/store";
import { explorerTxUrl } from "@/lib/anchor/constants";
import { AnchorCheck } from "./AnchorCheck";
import styles from "./AnchorPanel.module.css";

interface AnchorPanelProps {
  coinId: string;
}

function shortSignature(sig: string): string {
  return sig.length > 20 ? `${sig.slice(0, 8)}…${sig.slice(-8)}` : sig;
}

export async function AnchorPanel({ coinId }: AnchorPanelProps) {
  const [report, anchors] = await Promise.all([
    getRawReport(coinId),
    getAnchors(),
  ]);
  if (!report) return null;

  const entry = anchors?.entries[coinId];
  const recorded = Boolean(entry && entry.reportHash === report.reportHash);

  return (
    <section
      className={styles.card}
      aria-labelledby="fingerprint-heading"
    >
      <div className={styles.header}>
        <h2 id="fingerprint-heading" className={styles.heading}>
          Devnet fingerprint
        </h2>
        <span
          className={`${styles.statusPill} ${
            recorded ? styles.statusAnchored : styles.statusPending
          }`}
        >
          <span className={styles.statusDot} aria-hidden="true" />
          {recorded ? "Devnet anchored" : "Not anchored"}
        </span>
      </div>

      <div className={styles.hashBox}>
        <span className={styles.hashLabel}>Report SHA-256</span>
        <code className={`${styles.hashValue} tabular`}>
          {report.reportHash}
        </code>
      </div>

      {recorded && entry && (
        <dl className={styles.facts}>
          <div className={styles.fact}>
            <dt>Devnet tx</dt>
            <dd className={styles.monoVal}>
              <a
                href={explorerTxUrl(entry.signature)}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.explorerLink}
                aria-label={`Open transaction ${entry.signature} on Solana Explorer, devnet`}
                title={entry.signature}
              >
                {shortSignature(entry.signature)}
              </a>
            </dd>
          </div>
          <div className={styles.fact}>
            <dt>Solana slot</dt>
            <dd className={`${styles.monoVal} tabular`}>
              {entry.slot.toLocaleString("en-US")}
            </dd>
          </div>
        </dl>
      )}

      {recorded && entry ? (
        <>
          <p className={styles.note}>
            Computed from every number in this report and written to Solana
            devnet at snapshot time. Verifies the report was not edited after
            capture; does not verify upstream data accuracy.
          </p>
          <AnchorCheck
            report={report}
            signature={entry.signature}
            recordedHash={entry.reportHash}
          />
        </>
      ) : (
        <p className={styles.note}>
          This report&apos;s fingerprint has not been recorded on chain yet.
          Until it is, the hash above is a local digest with no on-chain record
          to compare against.
        </p>
      )}
    </section>
  );
}
