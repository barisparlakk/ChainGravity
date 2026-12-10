/**
 * Records each token report's fingerprint on Solana devnet with the Memo program.
 *
 *   HTTPS_PROXY=... NODE_USE_ENV_PROXY=1 npx tsx --env-file=.env scripts/anchor/run.ts
 *
 * Devnet only. Uses free faucet SOL. Never run against mainnet.
 * All RPC calls use plain fetch so the proxy env vars are honoured.
 */
import fs from "node:fs/promises";
import path from "node:path";
import bs58 from "bs58";
import { ComputeBudgetProgram, Keypair, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import { DEVNET_GENESIS_HASH, MEMO_PROGRAM_ID } from "../../lib/anchor/constants";
import { formatMemoLine, packMemos, selectUnanchored, type AnchorRecord, type MemoEntry } from "../../lib/anchor/memo";
import type { SnapshotIndex, TokenReport } from "../../lib/types";

const ROOT = process.cwd();
const RPC_URL = process.env.SOLANA_DEVNET_RPC_URL ?? "https://api.devnet.solana.com";
const ANCHORS_PATH = path.join(ROOT, "data", "anchors.json");
const ENV_PATH = path.join(ROOT, ".env");
const LAMPORTS_PER_SOL = 1_000_000_000;

interface AnchorsFile {
  network: "devnet";
  signer: string;
  anchoredAt: string;
  entries: Record<string, AnchorRecord>;
}

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!res.ok) throw new Error(`${method}: HTTP ${res.status}`);
  const body = (await res.json()) as { result?: T; error?: { message: string } };
  if (body.error) throw new Error(`${method}: ${body.error.message}`);
  return body.result as T;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getBalance(pubkey: string): Promise<number> {
  const r = await rpc<{ value: number }>("getBalance", [pubkey, { commitment: "confirmed" }]);
  return r.value;
}

async function waitForSignature(signature: string): Promise<number> {
  for (let i = 0; i < 60; i++) {
    const r = await rpc<{ value: Array<{ slot: number; err: unknown; confirmationStatus?: string } | null> }>(
      "getSignatureStatuses",
      [[signature], { searchTransactionHistory: true }],
    );
    const s = r.value[0];
    if (s) {
      if (s.err) throw new Error(`Transaction ${signature} failed: ${JSON.stringify(s.err)}`);
      if (s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized") return s.slot;
    }
    await sleep(1500);
  }
  throw new Error(`Timed out waiting for ${signature}`);
}

async function loadOrCreateSigner(): Promise<{ keypair: Keypair; created: boolean }> {
  const secret = process.env.DEVNET_ANCHOR_SECRET_KEY?.trim();
  if (secret) return { keypair: Keypair.fromSecretKey(bs58.decode(secret)), created: false };

  const keypair = Keypair.generate();
  let env = "";
  try {
    env = await fs.readFile(ENV_PATH, "utf8");
  } catch {
    // no .env yet
  }
  const sep = env.length === 0 || env.endsWith("\n") ? "" : "\n";
  await fs.writeFile(ENV_PATH, `${env}${sep}DEVNET_ANCHOR_SECRET_KEY=${bs58.encode(keypair.secretKey)}\n`);
  console.log(`Generated a devnet-only signer and saved its secret to .env`);
  return { keypair, created: true };
}

async function ensureFunds(pubkey: string, neededLamports: number): Promise<void> {
  const balance = await getBalance(pubkey);
  if (balance >= neededLamports) return;
  for (const sol of [1, 0.5, 0.1]) {
    try {
      const sig = await rpc<string>("requestAirdrop", [pubkey, Math.round(sol * LAMPORTS_PER_SOL)]);
      await waitForSignature(sig);
      console.log(`Airdropped ${sol} devnet SOL`);
      return;
    } catch (err) {
      console.log(`Airdrop of ${sol} SOL failed: ${(err as Error).message}`);
    }
  }
  console.error(`Fund ${pubkey} with devnet SOL at https://faucet.solana.com, then re-run.`);
  process.exit(1);
}

async function readReports(): Promise<MemoEntry[]> {
  const index = JSON.parse(await fs.readFile(path.join(ROOT, "data/snapshot/index.json"), "utf8")) as SnapshotIndex;
  const out: MemoEntry[] = [];
  for (const t of index.tokens) {
    const report = JSON.parse(
      await fs.readFile(path.join(ROOT, "data/snapshot/tokens", `${t.id}.json`), "utf8"),
    ) as TokenReport;
    out.push({ coinId: report.id, reportHash: report.reportHash, generatedAt: report.generatedAt });
  }
  return out;
}

async function writeAnchors(file: AnchorsFile): Promise<void> {
  const tmp = `${ANCHORS_PATH}.tmp`;
  await fs.writeFile(tmp, `${JSON.stringify(file, null, 2)}\n`);
  await fs.rename(tmp, ANCHORS_PATH);
}

async function main() {
  const genesis = await rpc<string>("getGenesisHash", []);
  if (genesis !== DEVNET_GENESIS_HASH) {
    throw new Error(`Refusing to run: ${RPC_URL} is not Solana devnet (genesis hash ${genesis}).`);
  }

  const { keypair } = await loadOrCreateSigner();
  const signer = keypair.publicKey.toBase58();
  console.log(`Signer (public key): ${signer}`);

  let existing: AnchorsFile | null = null;
  try {
    existing = JSON.parse(await fs.readFile(ANCHORS_PATH, "utf8")) as AnchorsFile;
  } catch {
    // first run
  }
  const state: AnchorsFile =
    existing && existing.signer === signer
      ? existing
      : { network: "devnet", signer, anchoredAt: new Date().toISOString(), entries: {} };

  const reports = await readReports();
  const todo = selectUnanchored(reports, state.entries);
  console.log(`${reports.length} reports, ${todo.length} to anchor, ${reports.length - todo.length} already recorded`);
  if (todo.length === 0) return;

  const groups = packMemos(todo.map(formatMemoLine));
  await ensureFunds(signer, groups.length * 10_000 + 100_000);

  const byLine = new Map(todo.map((e) => [formatMemoLine(e), e]));
  const memoProgram = new PublicKey(MEMO_PROGRAM_ID);
  let sent = 0;

  for (const group of groups) {
    const { value } = await rpc<{ value: { blockhash: string; lastValidBlockHeight: number } }>(
      "getLatestBlockhash",
      [{ commitment: "confirmed" }],
    );
    const tx = new Transaction({ feePayer: keypair.publicKey, recentBlockhash: value.blockhash });
    // The Memo program burns compute per byte (about 170k units for 440 bytes), close to the
    // 200k default. Raise the limit so full memos never fail; with no priority fee the cost stays 5000 lamports.
    tx.add(ComputeBudgetProgram.setComputeUnitLimit({ units: 300_000 }));
    tx.add(
      new TransactionInstruction({
        programId: memoProgram,
        keys: [{ pubkey: keypair.publicKey, isSigner: true, isWritable: false }],
        data: Buffer.from(group.join("\n"), "utf8"),
      }),
    );
    tx.sign(keypair);
    const signature = await rpc<string>("sendTransaction", [
      tx.serialize().toString("base64"),
      { encoding: "base64", preflightCommitment: "confirmed" },
    ]);
    const slot = await waitForSignature(signature);
    for (const line of group) {
      const e = byLine.get(line)!;
      state.entries[e.coinId] = { reportHash: e.reportHash, generatedAt: e.generatedAt, signature, slot };
    }
    state.anchoredAt = new Date().toISOString();
    await writeAnchors(state);
    sent += 1;
    console.log(`tx ${sent}/${groups.length}: ${group.length} memos, slot ${slot}, ${signature}`);
  }

  console.log(`Done: ${todo.length} memos in ${sent} transactions.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
