"use client";

import { useState } from "react";
import { DEVNET_RPC_URL } from "@/lib/anchor/constants";
import {
  verifyAgainstTransaction,
  type ParsedTransactionResult,
} from "@/lib/anchor/verify";
import type { TokenReport } from "@/lib/types";
import styles from "./AnchorCheck.module.css";

interface AnchorCheckProps {
  report: TokenReport;
  signature: string;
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

export function AnchorCheck({ report, signature }: AnchorCheckProps) {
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
    <>
      <button type="button" className="button" onClick={run} disabled={busy}>
        {busy ? "Verifying on devnet…" : "Verify on devnet"}
      </button>
      <div className={styles.result} role="status" aria-live="polite">
        {state.status === "match" && (
          <p>
            <strong className={styles.match}>Hash verified.</strong> Your browser recomputed the hash
            from this report and it equals the one in slot {state.slot.toLocaleString("en-US")}.
          </p>
        )}
        {state.status === "mismatch" && (
          <>
            <p>
              <strong className={styles.mismatch}>Hash mismatch.</strong> This report is not the one
              recorded in slot {state.slot.toLocaleString("en-US")}.
            </p>
            <p>
              On chain: <code>{state.recordedHash}</code>
            </p>
            <p>
              This page: <code>{state.localHash}</code>
            </p>
          </>
        )}
        {state.status === "problem" && <p className={styles.mismatch}>{state.message}</p>}
      </div>
    </>
  );
}
