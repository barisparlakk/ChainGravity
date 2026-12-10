import { getAnchors, getRawReport } from "@/lib/anchor/store";
import { explorerTxUrl } from "@/lib/anchor/constants";
import { AnchorCheck } from "./AnchorCheck";
import styles from "./AnchorPanel.module.css";

interface AnchorPanelProps {
  coinId: string;
}

function shortSignature(sig: string): string {
  return sig.length > 20 ? `${sig.slice(0, 10)}…${sig.slice(-10)}` : sig;
}

export async function AnchorPanel({ coinId }: AnchorPanelProps) {
  const [report, anchors] = await Promise.all([getRawReport(coinId), getAnchors()]);
  if (!report) return null;

  const entry = anchors?.entries[coinId];
  const recorded = Boolean(entry && entry.reportHash === report.reportHash);

  return (
    <div className={styles.panel} aria-labelledby="fingerprint-heading">
      <h3 id="fingerprint-heading" className={styles.heading}>
        {recorded
          ? "Fingerprint recorded on Solana devnet"
          : "This report's fingerprint has not been recorded on chain yet."}
      </h3>

      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>Report fingerprint (sha256)</dt>
          <dd className={`${styles.hash} tabular`}>{report.reportHash}</dd>
        </div>
        {recorded && entry && (
          <>
            <div className={styles.fact}>
              <dt>Transaction</dt>
              <dd className={styles.wrap}>
                <a
                  href={explorerTxUrl(entry.signature)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open transaction ${entry.signature} on Solana Explorer, devnet`}
                >
                  {shortSignature(entry.signature)}
                </a>{" "}
                <span className={styles.muted}>on Solana Explorer, devnet</span>
              </dd>
            </div>
            <div className={styles.fact}>
              <dt>Slot</dt>
              <dd className="tabular">{entry.slot.toLocaleString("en-US")}</dd>
            </div>
          </>
        )}
      </dl>

      {recorded && entry ? (
        <>
          <p className={styles.note}>
            A fingerprint is a short code computed from every number in this report. Change
            one digit and the code changes. We wrote it to Solana&apos;s public test network
            (devnet) at snapshot time, so the report can be checked later. It shows the
            report has not been edited since. It does not show the data is right.
          </p>
          <AnchorCheck
            report={report}
            signature={entry.signature}
            recordedHash={entry.reportHash}
          />
        </>
      ) : (
        <p className={styles.note}>
          Until it is, the code above is only a label we computed ourselves, and there is
          nothing on chain to compare it with.
        </p>
      )}
    </div>
  );
}
