"use client";

import { useState } from "react";
import { DEVNET_RPC_URL } from "@/lib/anchor/constants";
import { verifyAgainstTransaction, type ParsedTransactionResult } from "@/lib/anchor/verify";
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
  | { status: "mismatch"; slot: number; recordedHash: string; localHash: string }
  | { status: "problem"; message: string };

async function fetchTransaction(signature: string): Promise<ParsedTransactionResult | null> {
  const res = await fetch(DEVNET_RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getTransaction",
      params: [
        signature,
        { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" },
      ],
    }),
  });
  if (!res.ok) throw new Error(`The devnet server answered with HTTP ${res.status}.`);
  const body = (await res.json()) as { result?: ParsedTransactionResult | null; error?: { message: string } };
  if (body.error) throw new Error(body.error.message);
  return body.result ?? null;
}

export function AnchorCheck({ report, signature, recordedHash }: AnchorCheckProps) {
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
      <div className={styles.checkRow}>
        <button type="button" className={styles.checkButton} onClick={run} disabled={busy}>
          {busy ? "Checking…" : "Check it yourself"}
        </button>
        <p className={styles.checkHelp}>
          Your browser reads the transaction straight from Solana devnet and recomputes the
          fingerprint from the report on this page. No wallet needed.
        </p>
      </div>

      <div className={styles.result} role="status" aria-live="polite">
        {state.status === "match" && (
          <div className={styles.resultMatch}>
            <p className={styles.resultTitle}>
              Match: the report on this page is the one recorded at slot{" "}
              <span className="tabular">{state.slot.toLocaleString("en-US")}</span>.
            </p>
            <p className={styles.resultDetail}>
              Recomputed here and read from the chain, both give{" "}
              <span className={`${styles.hash} tabular`}>{recordedHash}</span>
            </p>
          </div>
        )}
        {state.status === "mismatch" && (
          <div className={styles.resultMismatch}>
            <p className={styles.resultTitle}>
              Mismatch: the report on this page is not the one recorded at slot{" "}
              <span className="tabular">{state.slot.toLocaleString("en-US")}</span>.
            </p>
            <dl className={styles.mismatchList}>
              <div>
                <dt>Recorded on chain</dt>
                <dd className={`${styles.hash} tabular`}>{state.recordedHash}</dd>
              </div>
              <div>
                <dt>Computed from this page</dt>
                <dd className={`${styles.hash} tabular`}>{state.localHash}</dd>
              </div>
            </dl>
          </div>
        )}
        {state.status === "problem" && (
          <p className={styles.resultProblem}>{state.message}</p>
        )}
      </div>
    </div>
  );
}
