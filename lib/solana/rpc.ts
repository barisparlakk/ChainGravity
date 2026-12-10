import { PublicKey } from "@solana/web3.js";
import type { BridgeCheck, SolanaMintCheck, SourceRef } from "../types";
import {
  SPL_TOKEN_PROGRAM,
  TOKEN_2022_PROGRAM,
  WORMHOLE_TOKEN_BRIDGE_PROGRAM,
  getKnownProgramLabel,
} from "./known-programs";
import {
  WORMHOLE_MINT_SIGNER,
  decodeWormholeWrappedMeta,
  deriveWrappedMetaPda,
  matchesCoingeckoAddress,
} from "./wormhole";

const DEFAULT_RPC_URL = "https://api.mainnet-beta.solana.com";
const RPC_MIN_INTERVAL_MS = 260; // <= 4 req/s
const RPC_MAX_TRIES = 3;
const RPC_TIMEOUT_MS = 20_000;

export interface RpcRequestLog {
  ts: string;
  provider: "solana-rpc";
  path: string;
  status: number;
  ms: number;
  error?: string;
}

export interface RpcClientOptions {
  rpcUrl?: string;
  minIntervalMs?: number;
  maxTries?: number;
  timeoutMs?: number;
  onLog?: (entry: RpcRequestLog) => void;
}

interface JsonRpcError {
  code?: number;
  message?: string;
}

interface AccountInfoResult<TData> {
  context?: { slot?: number };
  value?: {
    owner?: string;
    data?: TData;
  } | null;
}

interface JsonParsedMintData {
  parsed?: {
    type?: string;
    info?: {
      supply?: string;
      decimals?: number;
      mintAuthority?: string | null;
      freezeAuthority?: string | null;
    };
  };
}

type Base64AccountData = [string, string];

interface RpcCallResult<T> {
  ok: boolean;
  result: T | null;
  fetchedAt: string;
  error: string | null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class SolanaRpcClient {
  private readonly rpcUrl: string;
  private readonly minIntervalMs: number;
  private readonly maxTries: number;
  private readonly timeoutMs: number;
  private readonly onLog?: (entry: RpcRequestLog) => void;
  private gateChain: Promise<void> = Promise.resolve();
  private lastCallAt = 0;

  constructor(options: RpcClientOptions = {}) {
    this.rpcUrl =
      options.rpcUrl?.trim() ||
      process.env.SOLANA_RPC_URL?.trim() ||
      DEFAULT_RPC_URL;
    this.minIntervalMs = options.minIntervalMs ?? RPC_MIN_INTERVAL_MS;
    this.maxTries = options.maxTries ?? RPC_MAX_TRIES;
    this.timeoutMs = options.timeoutMs ?? RPC_TIMEOUT_MS;
    this.onLog = options.onLog;
  }

  private acquireSlot(): Promise<void> {
    const next = this.gateChain.then(async () => {
      const now = Date.now();
      const waitMs = this.lastCallAt + this.minIntervalMs - now;
      if (waitMs > 0) {
        await sleep(waitMs);
      }
      this.lastCallAt = Date.now();
    });
    this.gateChain = next.catch(() => {});
    return next;
  }

  private async rpcCall<T>(
    method: string,
    params: unknown[],
    logPath: string,
  ): Promise<RpcCallResult<T>> {
    const payload = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params,
    });

    let lastError = "unknown_error";
    let fetchedAt = new Date().toISOString();

    for (let attempt = 1; attempt <= this.maxTries; attempt++) {
      await this.acquireSlot();
      const startedAt = Date.now();
      const ts = new Date(startedAt).toISOString();
      fetchedAt = ts;

      try {
        const res = await fetch(this.rpcUrl, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: payload,
          signal: AbortSignal.timeout(this.timeoutMs),
        });
        const status = res.status;
        const rawText = await res.text();
        const ms = Date.now() - startedAt;

        if (status >= 200 && status < 300) {
          let parsed: { result?: T; error?: JsonRpcError };
          try {
            parsed = JSON.parse(rawText) as { result?: T; error?: JsonRpcError };
          } catch (err) {
            const msg =
              err instanceof Error
                ? `JSON parse error: ${err.message}`
                : "JSON parse error";
            this.onLog?.({ ts, provider: "solana-rpc", path: logPath, status, ms, error: msg });
            return { ok: false, result: null, fetchedAt, error: msg };
          }

          if (parsed.error) {
            const msg =
              `RPC ${parsed.error.code ?? ""}: ${parsed.error.message ?? "error"}`.trim();
            this.onLog?.({ ts, provider: "solana-rpc", path: logPath, status, ms, error: msg });
            lastError = msg;
            if (attempt < this.maxTries) {
              await sleep(1_500 * attempt);
              continue;
            }
            return { ok: false, result: null, fetchedAt, error: lastError };
          }

          this.onLog?.({ ts, provider: "solana-rpc", path: logPath, status, ms });
          return {
            ok: true,
            result: parsed.result ?? null,
            fetchedAt,
            error: null,
          };
        }

        const errMsg = `HTTP ${status}`;
        this.onLog?.({ ts, provider: "solana-rpc", path: logPath, status, ms, error: errMsg });
        lastError = errMsg;
        if ((status === 429 || status >= 500) && attempt < this.maxTries) {
          const retryAfter = res.headers.get("retry-after");
          const retryAfterSec = retryAfter ? Number(retryAfter) : NaN;
          const delayMs =
            Number.isFinite(retryAfterSec) && retryAfterSec > 0
              ? Math.min(Math.ceil(retryAfterSec * 1000), 60_000)
              : status === 429
                ? 3_000 * attempt
                : 1_500 * Math.pow(2, attempt - 1);
          await sleep(delayMs);
          continue;
        }
        return { ok: false, result: null, fetchedAt, error: lastError };
      } catch (err) {
        const ms = Date.now() - startedAt;
        const errMsg = err instanceof Error ? err.message : String(err);
        this.onLog?.({ ts, provider: "solana-rpc", path: logPath, status: 0, ms, error: errMsg });
        lastError = errMsg;
        if (attempt < this.maxTries) {
          await sleep(1_500 * Math.pow(2, attempt - 1));
          continue;
        }
      }
    }

    return { ok: false, result: null, fetchedAt, error: lastError };
  }

  async getAccountInfoJsonParsed(
    address: string,
  ): Promise<RpcCallResult<AccountInfoResult<JsonParsedMintData>>> {
    return this.rpcCall<AccountInfoResult<JsonParsedMintData>>(
      "getAccountInfo",
      [address, { encoding: "jsonParsed" }],
      `getAccountInfo ${address}`,
    );
  }

  async getAccountInfoBase64(
    address: string,
  ): Promise<RpcCallResult<AccountInfoResult<Base64AccountData>>> {
    return this.rpcCall<AccountInfoResult<Base64AccountData>>(
      "getAccountInfo",
      [address, { encoding: "base64" }],
      `getAccountInfo ${address}`,
    );
  }
}

export interface MintCheckOutcome {
  validMint: boolean;
  invalidReason: string | null;
  mintCheck: SolanaMintCheck | null;
  sources: SourceRef[];
}

export function isValidSolanaPublicKey(address: string): boolean {
  try {
    new PublicKey(address);
    return true;
  } catch {
    return false;
  }
}

export async function checkSolanaMint(
  rpc: SolanaRpcClient,
  mintAddress: string,
  priceUsd: number | null,
  detailPlatforms: Readonly<
    Record<string, { contract_address?: string | null } | undefined>
  >,
): Promise<MintCheckOutcome> {
  const sources: SourceRef[] = [];

  if (!isValidSolanaPublicKey(mintAddress)) {
    return {
      validMint: false,
      invalidReason: "Invalid Solana public key",
      mintCheck: null,
      sources,
    };
  }

  const mintRes = await rpc.getAccountInfoJsonParsed(mintAddress);
  sources.push({
    provider: "solana-rpc",
    path: `getAccountInfo ${mintAddress}`,
    fetchedAt: mintRes.fetchedAt,
  });

  if (!mintRes.ok || !mintRes.result) {
    return {
      validMint: false,
      invalidReason: `Solana RPC error: ${mintRes.error ?? "unknown"}`,
      mintCheck: null,
      sources,
    };
  }

  const slot = mintRes.result.context?.slot ?? 0;
  const value = mintRes.result.value ?? null;
  if (!value) {
    return {
      validMint: false,
      invalidReason: "Solana mint account not found onchain",
      mintCheck: null,
      sources,
    };
  }

  const owner = typeof value.owner === "string" ? value.owner : null;
  const program: "spl-token" | "token-2022" | "other" =
    owner === SPL_TOKEN_PROGRAM
      ? "spl-token"
      : owner === TOKEN_2022_PROGRAM
        ? "token-2022"
        : "other";

  const parsed = value.data?.parsed;
  const info = parsed?.info;
  const isTokenProgram = program === "spl-token" || program === "token-2022";
  const hasMintFields =
    parsed?.type === "mint" &&
    typeof info?.supply === "string" &&
    typeof info?.decimals === "number" &&
    Number.isFinite(info.decimals);

  if (!isTokenProgram || !hasMintFields || !info) {
    return {
      validMint: false,
      invalidReason: `Account is not a valid SPL/Token-2022 mint (owner: ${owner ?? "unknown"}, type: ${parsed?.type ?? "unparsed"})`,
      mintCheck: null,
      sources,
    };
  }

  const supplyRaw = info.supply!;
  const decimals = info.decimals!;
  const supply = Number(supplyRaw) / Math.pow(10, decimals);
  const mintAuthority =
    typeof info.mintAuthority === "string" ? info.mintAuthority : null;
  const freezeAuthority =
    typeof info.freezeAuthority === "string" ? info.freezeAuthority : null;

  let bridge: BridgeCheck;

  if (mintAuthority === null) {
    bridge = { kind: "fixed-supply" };
  } else {
    let wormholeBridge: BridgeCheck | null = null;

    if (mintAuthority === WORMHOLE_MINT_SIGNER) {
      const metaPda = deriveWrappedMetaPda(mintAddress);
      const metaRes = await rpc.getAccountInfoBase64(metaPda);
      sources.push({
        provider: "solana-rpc",
        path: `getAccountInfo ${metaPda}`,
        fetchedAt: metaRes.fetchedAt,
      });

      const metaVal = metaRes.ok ? (metaRes.result?.value ?? null) : null;
      if (
        metaVal &&
        metaVal.owner === WORMHOLE_TOKEN_BRIDGE_PROGRAM &&
        Array.isArray(metaVal.data) &&
        typeof metaVal.data[0] === "string"
      ) {
        const decoded = decodeWormholeWrappedMeta(
          Buffer.from(metaVal.data[0], "base64"),
        );
        if (decoded) {
          wormholeBridge = {
            kind: "wormhole-portal",
            originChainId: decoded.originChainId,
            originChainName: decoded.originChainName,
            originAddress: decoded.originAddress,
            matchesCoingecko: matchesCoingeckoAddress(decoded, detailPlatforms),
          };
        }
      }
    }

    if (wormholeBridge) {
      bridge = wormholeBridge;
    } else {
      const authRes = await rpc.getAccountInfoBase64(mintAuthority);
      sources.push({
        provider: "solana-rpc",
        path: `getAccountInfo ${mintAuthority}`,
        fetchedAt: authRes.fetchedAt,
      });
      const authOwner =
        authRes.ok && typeof authRes.result?.value?.owner === "string"
          ? authRes.result.value.owner
          : null;
      bridge = {
        kind: "authority",
        authority: mintAuthority,
        authorityOwnerProgram: authOwner,
        authorityOwnerLabel: getKnownProgramLabel(authOwner),
      };
    }
  }

  const supplyValueUsd =
    priceUsd !== null && Number.isFinite(priceUsd) && Number.isFinite(supply)
      ? supply * priceUsd
      : null;

  return {
    validMint: true,
    invalidReason: null,
    mintCheck: {
      mint: mintAddress,
      program,
      supplyRaw,
      decimals,
      supply,
      mintAuthority,
      freezeAuthority,
      bridge,
      supplyValueUsd,
      slot,
      checkedAt: mintRes.fetchedAt,
      error: null,
    },
    sources,
  };
}
