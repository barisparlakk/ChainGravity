import { MEMO_PROGRAM_ID } from "./constants";
import { hashReportWeb } from "./canonical";
import { parseMemo, type MemoEntry } from "./memo";

/** The parts of a `getTransaction` (jsonParsed) result that we read. */
export interface ParsedTransactionResult {
  slot: number;
  meta?: { err: unknown } | null;
  transaction: {
    message: {
      instructions: Array<{ programId?: string; program?: string; parsed?: unknown }>;
    };
  };
}

export function extractMemoText(tx: ParsedTransactionResult): string[] {
  const texts: string[] = [];
  for (const ix of tx.transaction.message.instructions) {
    if (ix.programId === MEMO_PROGRAM_ID && typeof ix.parsed === "string") {
      texts.push(ix.parsed);
    }
  }
  return texts;
}

export type VerifyOutcome =
  | { kind: "match"; slot: number; recordedHash: string; localHash: string }
  | { kind: "mismatch"; slot: number; recordedHash: string; localHash: string }
  | { kind: "missing"; slot: number };

/** Compares the report shown on the page with the line recorded for it in the transaction. */
export async function verifyAgainstTransaction(
  report: { id: string },
  tx: ParsedTransactionResult,
): Promise<VerifyOutcome> {
  const entries: MemoEntry[] = extractMemoText(tx).flatMap(parseMemo);
  const entry = entries.find((e) => e.coinId === report.id);
  if (!entry) return { kind: "missing", slot: tx.slot };
  const localHash = await hashReportWeb(report);
  const kind = localHash === entry.reportHash ? "match" : "mismatch";
  return { kind, slot: tx.slot, recordedHash: entry.reportHash, localHash };
}
