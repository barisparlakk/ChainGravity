"use client";

import { useState } from "react";
import { DEVNET_RPC_URL } from "@/lib/anchor/constants";
import {
  verifyAgainstTransaction,
  type ParsedTransactionResult,
} from "@/lib/anchor/verify";
import type { TokenReport } from "@/lib/types";
import styles from "./AnchorPanel.module.css";

interface AnchorCheckProps {
  report: TokenReport;
  signature: string;
  recordedHash: string;
}

type CheckState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "match"; slot: number }
  | {
      status: "mismatch";
      slot: number;
      recordedHash: string;
      localHash: string;
    }
  | { status: "problem"; message: string };

async function fetchTransaction(
  signature: string
): Promise<ParsedTransactionResult | null> {
  const res = await fetch(DEVNET_RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getTransaction",
      params: [
        signature,
        {
          encoding: "jsonParsed",
          maxSupportedTransactionVersion: 0,
          commitment: "confirmed",
        },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`The devnet server answered with HTTP ${res.status}.`);
  }
  const body = (await res.json()) as {
    result?: ParsedTransactionResult | null;
    error?: { message: string };
  };
  if (body.error) throw new Error(body.error.message);
  return body.result ?? null;
}

export function AnchorCheck({
  report,
  signature,
  recordedHash,
}: AnchorCheckProps) {
  const [state, setState] = useState<CheckState>({ status: "idle" });

  async function run() {
    setState({ status: "checking" });
    try {
      const tx = await fetchTransaction(signature);
      if (!tx) {
        setState({
          status: "problem",
          message:
            "Solana devnet did not return this transaction. Devnet is sometimes reset, which erases old records. Try again in a minute.",
        });
        return;
      }
      const outcome = await verifyAgainstTransaction(report, tx);
      if (outcome.kind === "missing") {
        setState({
          status: "problem",
          message: `The transaction was found, but it has no line for ${report.id}.`,
        });
      } else if (outcome.kind === "match") {
        setState({ status: "match", slot: outcome.slot });
      } else {
        setState({
          status: "mismatch",
          slot: outcome.slot,
          recordedHash: outcome.recordedHash,
          localHash: outcome.localHash,
        });
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Unknown error.";
      setState({
        status: "problem",
        message: `Your browser could not complete the check (${detail}). Check your connection and try again, or open the transaction on Solana Explorer.`,
      });
    }
  }

  const busy = state.status === "checking";

  return (
    <div className={styles.check}>
      <button
        type="button"
        className={styles.checkButton}
        onClick={run}
        disabled={busy}
      >
        {busy ? "Verifying on devnet…" : "Verify on devnet"}
      </button>
      <p className={styles.checkHelp}>
        Reads the devnet transaction directly from your browser and recomputes
        the report hash locally. No wallet needed.
      </p>

      <div className={styles.result} role="status" aria-live="polite">
        {state.status === "match" && (
          <div className={styles.resultMatch}>
            <div className={styles.resultBadgeRow}>
              <span className={styles.matchBadge}>Hash verified</span>
              <span className={`${styles.resultSlot} tabular`}>
                Slot {state.slot.toLocaleString("en-US")}
              </span>
            </div>
            <p className={styles.resultDetail}>
              Recomputed locally and matched against Solana devnet:{" "}
              <code className={styles.inlineHash}>{recordedHash}</code>
            </p>
          </div>
        )}
        {state.status === "mismatch" && (
          <div className={styles.resultMismatch}>
            <div className={styles.resultBadgeRow}>
              <span className={styles.mismatchBadge}>Hash mismatch</span>
              <span className={`${styles.resultSlot} tabular`}>
                Slot {state.slot.toLocaleString("en-US")}
              </span>
            </div>
            <p className={styles.resultDetail}>
              The report on this page does not match the hash recorded on chain.
            </p>
            <dl className={styles.mismatchList}>
              <div>
                <dt>Recorded on chain</dt>
                <dd>
                  <code className={styles.inlineHash}>
                    {state.recordedHash}
                  </code>
                </dd>
              </div>
              <div>
                <dt>Computed from this page</dt>
                <dd>
                  <code className={styles.inlineHash}>{state.localHash}</code>
                </dd>
              </div>
            </dl>
          </div>
        )}
        {state.status === "problem" && (
          <div className={styles.resultProblemBox}>
            <p className={styles.resultProblem}>{state.message}</p>
          </div>
        )}
      </div>
    </div>
  );
}
