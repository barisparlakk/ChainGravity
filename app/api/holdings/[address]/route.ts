import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { getIndex } from "@/lib/data";
import {
  aggregateByMint,
  matchHoldings,
  parseTokenAccounts,
  type HoldingsResponse,
  type TokenAccountBalance,
} from "@/lib/holdings";

export const dynamic = "force-dynamic";

const TOKEN_PROGRAMS = [
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
] as const;

const MEMO_MS = 60_000;
const MEMO_MAX = 200;
const memo = new Map<string, { at: number; body: HoldingsResponse }>();

class RpcError extends Error {}

interface TokenAccountsResult {
  context?: { slot?: number };
  value?: unknown;
}

async function tokenAccountsFor(
  rpcUrl: string,
  owner: string,
  programId: string,
): Promise<{ slot: number | null; accounts: TokenAccountBalance[] }> {
  let res: Response;
  try {
    res = await fetch(rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getTokenAccountsByOwner",
        params: [owner, { programId }, { encoding: "jsonParsed" }],
      }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch {
    throw new RpcError("The Solana RPC did not answer in time.");
  }
  if (res.status === 429)
    throw new RpcError("The Solana RPC is rate-limiting requests.");
  if (!res.ok)
    throw new RpcError(`The Solana RPC returned HTTP ${res.status}.`);
  let json: { result?: TokenAccountsResult; error?: { message?: string } };
  try {
    json = (await res.json()) as typeof json;
  } catch {
    throw new RpcError(
      "The Solana RPC did not finish answering. Wallets with thousands of token accounts can time out.",
    );
  }
  if (json.error || !json.result) {
    throw new RpcError(
      json.error?.message ?? "The Solana RPC returned no result.",
    );
  }
  return {
    slot:
      typeof json.result.context?.slot === "number"
        ? json.result.context.slot
        : null,
    accounts: parseTokenAccounts(json.result.value),
  };
}

function json(body: unknown, status: number, cacheable: boolean) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": cacheable ? "public, s-maxage=60" : "no-store",
    },
  });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ address: string }> },
) {
  const { address } = await params;

  let owner: string;
  try {
    const key = new PublicKey(address);
    // PublicKey accepts anything that decodes to <= 32 bytes; require exactly 32.
    if (key.toBytes().length !== 32) throw new Error("length");
    owner = key.toBase58();
  } catch {
    return json(
      {
        error:
          "That is not a Solana wallet address. Addresses are 32 to 44 letters and numbers.",
      },
      400,
      false,
    );
  }

  const hit = memo.get(owner);
  if (hit && Date.now() - hit.at < MEMO_MS) return json(hit.body, 200, true);

  const rpcUrl =
    process.env.SOLANA_RPC_URL ?? "https://api.mainnet-beta.solana.com";

  let results;
  try {
    results = await Promise.all(
      TOKEN_PROGRAMS.map((p) => tokenAccountsFor(rpcUrl, owner, p)),
    );
  } catch (err) {
    const message =
      err instanceof RpcError ? err.message : "The Solana RPC request failed.";
    return json(
      { error: `${message} Wait a minute and check again.` },
      502,
      false,
    );
  }

  const index = await getIndex();
  const accounts = results.flatMap((r) => r.accounts);
  const balances = aggregateByMint(accounts);
  const holdings = matchHoldings(balances, index.tokens);
  const slots = results
    .map((r) => r.slot)
    .filter((s): s is number => s !== null);

  const body: HoldingsResponse = {
    address: owner,
    checkedAt: new Date().toISOString(),
    slot: slots.length ? Math.min(...slots) : null,
    tokenAccounts: accounts.length,
    holdingCount: balances.size,
    matched: holdings.length,
    studySize: index.tokens.length,
    snapshotGeneratedAt: index.generatedAt,
    sources: TOKEN_PROGRAMS.map(
      (p) => `getTokenAccountsByOwner (program ${p})`,
    ),
    holdings,
  };

  if (memo.size >= MEMO_MAX) {
    const oldest = memo.keys().next().value;
    if (oldest !== undefined) memo.delete(oldest);
  }
  memo.set(owner, { at: Date.now(), body });
  return json(body, 200, true);
}
