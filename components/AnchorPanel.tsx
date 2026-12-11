import { getAnchors, getRawReport } from "@/lib/anchor/store";
import { explorerTxUrl } from "@/lib/anchor/constants";
import { formatAddress } from "@/lib/format";
import { AnchorCheck } from "./AnchorCheck";

export async function AnchorPanel({ coinId }: { coinId: string }) {
  const [report, anchors] = await Promise.all([getRawReport(coinId), getAnchors()]);
  if (!report) return null;

  const entry = anchors?.entries[coinId];
  const recorded = entry && entry.reportHash === report.reportHash ? entry : null;

  return (
    <section aria-labelledby="fingerprint-heading">
      <h2 id="fingerprint-heading">Has this report been changed?</h2>
      {recorded ? (
        <>
          <p>
            We wrote this report&apos;s hash to Solana devnet when it was measured. Check it from
            your browser, no wallet needed. It proves the report was not edited later, not that the
            source data was right.
          </p>
          <AnchorCheck report={report} signature={recorded.signature} />
          <dl className="facts num">
            <div>
              <dt>Report hash</dt>
              <dd>
                <code title={report.reportHash}>{formatAddress(report.reportHash, 8, 8)}</code>
              </dd>
            </div>
            <div>
              <dt>Devnet transaction</dt>
              <dd>
                <a
                  href={explorerTxUrl(recorded.signature)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={recorded.signature}
                >
                  <code>{formatAddress(recorded.signature, 6, 6)}</code>
                </a>
              </dd>
            </div>
            <div>
              <dt>Slot</dt>
              <dd>{recorded.slot.toLocaleString("en-US")}</dd>
            </div>
          </dl>
        </>
      ) : (
        <p>
          This report&apos;s hash is not on chain yet, so there is nothing to compare it with. The
          hash is <code>{report.reportHash}</code>.
        </p>
      )}
    </section>
  );
}
