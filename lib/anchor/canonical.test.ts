import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { canonicalJson as nodeCanonical, hashReport } from "../pipeline/hash";
import type { TokenReport } from "../types";
import { canonicalJson, hashReportWeb } from "./canonical";
import { formatMemoLine } from "./memo";
import { MEMO_PROGRAM_ID } from "./constants";
import { verifyAgainstTransaction, type ParsedTransactionResult } from "./verify";

const TOKENS_DIR = path.join(process.cwd(), "data", "snapshot", "tokens");

async function loadReports(): Promise<TokenReport[]> {
  const files = (await fs.readdir(TOKENS_DIR)).filter((f) => f.endsWith(".json"));
  return Promise.all(files.map(async (f) => JSON.parse(await fs.readFile(path.join(TOKENS_DIR, f), "utf8")) as TokenReport));
}

describe("browser-safe canonical hashing", () => {
  it("matches the node implementation on tricky values", () => {
    const v = { b: [undefined, 1, "é "], a: { z: null, y: undefined, x: 1.5e-7 }, c: -0 };
    assert.equal(canonicalJson(v), nodeCanonical(v));
  });

  it("reproduces every stored reportHash in the snapshot, also after a JSON round trip", async () => {
    const reports = await loadReports();
    assert.ok(reports.length > 0);
    for (const r of reports) {
      assert.equal(await hashReportWeb(r), hashReport(r));
      assert.equal(await hashReportWeb(r), r.reportHash, `hash mismatch for ${r.id}`);
      const roundTripped = JSON.parse(JSON.stringify(r));
      assert.equal(await hashReportWeb(roundTripped), r.reportHash);
    }
  });
});

describe("verifyAgainstTransaction", () => {
  it("reports match, mismatch and missing", async () => {
    const [report] = await loadReports();
    const hash = await hashReportWeb(report);
    const tx = (memo: string): ParsedTransactionResult => ({
      slot: 42,
      transaction: {
        message: {
          instructions: [{ programId: MEMO_PROGRAM_ID, program: "spl-memo", parsed: memo }],
        },
      },
    });
    const line = (coinId: string, reportHash: string) =>
      formatMemoLine({ coinId, reportHash, generatedAt: report.generatedAt });

    const ok = await verifyAgainstTransaction(report, tx(`${line("other", "0".repeat(64))}\n${line(report.id, hash)}`));
    assert.equal(ok.kind, "match");

    const bad = await verifyAgainstTransaction(report, tx(line(report.id, "f".repeat(64))));
    assert.equal(bad.kind, "mismatch");

    const tampered = await verifyAgainstTransaction({ ...report, priceUsd: 123456 } as TokenReport, tx(line(report.id, hash)));
    assert.equal(tampered.kind, "mismatch");

    const none = await verifyAgainstTransaction(report, tx(line("other", "0".repeat(64))));
    assert.deepEqual(none, { kind: "missing", slot: 42 });
  });
});
