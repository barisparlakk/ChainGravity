import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import {
  cgGet,
  getRequestLogs,
  loadEnvIfNeeded,
  recordRequest,
  writeRequestLogs,
} from "./cg.ts";
import type { RequestLogEntry } from "./cg.ts";

const CRITERIA = {
  minTopPoolReserveUsd: 10000,
  minHolderPoints: 14,
  minDailyCandles: 30,
  minQualifyingCoins: 30,
} as const;

const TOP_COINS_LIMIT = 150;
const MAX_OTHER_SIDES = 3;
const COIN_CONCURRENCY = 6;
const RPC_MIN_INTERVAL_MS = 260; // <= 4 req/s
const RPC_MAX_TRIES = 3;
const RPC_TIMEOUT_MS = 20_000;

const SPL_TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

interface NetworkItem {
  id?: string;
  attributes?: {
    name?: string;
    coingecko_asset_platform_id?: string | null;
  };
}

interface NetworksResponse {
  data?: NetworkItem[];
  links?: {
    next?: string | null;
  };
}

interface CoinListItem {
  id: string;
  symbol: string;
  name: string;
  platforms?: Record<string, string | null>;
}

interface MarketItem {
  id: string;
  symbol: string;
  name: string;
  market_cap: number | null;
}

interface CoinDetailResponse {
  id?: string;
  symbol?: string;
  name?: string;
  asset_platform_id?: string | null;
  detail_platforms?: Record<
    string,
    {
      decimal_place?: number | null;
      contract_address?: string | null;
      geckoterminal_url?: string | null;
    }
  >;
}

interface OnchainPoolResource {
  id?: string;
  type?: string;
  attributes?: {
    address?: string;
    name?: string;
    reserve_in_usd?: string | number | null;
    volume_usd?: {
      h24?: string | number | null;
    };
    pool_created_at?: string | null;
  };
  relationships?: {
    base_token?: {
      data?: {
        id?: string;
        type?: string;
      };
    };
  };
}

interface OnchainTokenResponse {
  data?: {
    id?: string;
    attributes?: {
      total_reserve_in_usd?: string | number | null;
      volume_usd?: {
        h24?: string | number | null;
      };
      market_cap_usd?: string | number | null;
      fdv_usd?: string | number | null;
      normalized_total_supply?: string | number | null;
      coingecko_coin_id?: string | null;
    };
  };
  included?: OnchainPoolResource[];
}

interface HoldersChartResponse {
  data?: {
    attributes?: {
      token_holders_list?: Array<[string, number | string]>;
    };
  };
}

interface OhlcvResponse {
  data?: {
    attributes?: {
      ohlcv_list?: unknown[];
    };
  };
}

interface SearchPoolsResponse {
  data?: OnchainPoolResource[];
}

interface SolanaRpcResponse {
  result?: {
    value?: {
      owner?: string;
      data?: {
        parsed?: {
          info?: {
            supply?: string;
            decimals?: number;
            mintAuthority?: string | null;
            freezeAuthority?: string | null;
          };
        };
      };
    } | null;
  };
  error?: {
    code?: number;
    message?: string;
  };
}

interface TopPoolInfo {
  address: string;
  name: string;
  reserveUsd: number | null;
  volume24hUsd: number | null;
  createdAt: string | null;
}

interface SideResult {
  platform: string;
  network: string;
  address: string;
  isSolana: boolean;
  fetched: boolean;
  tokenStatus: number | null;
  totalReserveUsd: number | null;
  volume24hUsd: number | null;
  topPool: TopPoolInfo | null;
  poolCount: number;
  holders: {
    status: number | null;
    points: number;
    first: [string, number] | null;
    last: [string, number] | null;
  };
  tokenOhlcv: {
    status: number | null;
    candles: number;
  };
  poolOhlcv: {
    status: number | null;
    candles: number;
  };
  qualifies: boolean;
}

interface SolanaRpcInfo {
  owner: string | null;
  program: "spl-token" | "token-2022" | "other" | null;
  supply: string | null;
  decimals: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  error?: string;
}

interface CoinResult {
  id: string;
  symbol: string;
  name: string;
  marketCapUsd: number | null;
  homePlatform: string | null;
  qualified: boolean;
  reasons: string[];
  altSolanaMint: { address: string; reserveUsd: number } | null;
  altSearchError?: string;
  solanaRpc: SolanaRpcInfo;
  sides: SideResult[];
}

interface ProbeCounts {
  candidates: number;
  probed: number;
  qualified: number;
  qualifiedHomeNotSolana: number;
  qualifiedHomeSolana: number;
  qualifiedHomeNull: number;
  calls: number;
  failedCalls: number;
}

interface ProbeResult {
  generatedAt: string;
  criteria: {
    minTopPoolReserveUsd: number;
    minHolderPoints: number;
    minDailyCandles: number;
    minQualifyingCoins: number;
  };
  counts: ProbeCounts;
  gatePassed: boolean;
  coins: CoinResult[];
}

function parseNum(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (true) {
      const idx = nextIndex++;
      if (idx >= items.length) return;
      results[idx] = await fn(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

let rpcGateChain: Promise<void> = Promise.resolve();
let lastRpcCallAt = 0;

function acquireRpcSlot(): Promise<void> {
  const next = rpcGateChain.then(async () => {
    const now = Date.now();
    const waitMs = lastRpcCallAt + RPC_MIN_INTERVAL_MS - now;
    if (waitMs > 0) {
      await sleep(waitMs);
    }
    lastRpcCallAt = Date.now();
  });
  rpcGateChain = next.catch(() => {});
  return next;
}

async function fetchSolanaAccountInfo(mint: string): Promise<SolanaRpcInfo> {
  const rpcUrl = process.env.SOLANA_RPC_URL?.trim() || "https://api.mainnet-beta.solana.com";
  const logUrl = `solana-rpc:getAccountInfo/${mint}`;
  const payload = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "getAccountInfo",
    params: [mint, { encoding: "jsonParsed" }],
  });

  let lastError = "unknown_error";

  for (let attempt = 1; attempt <= RPC_MAX_TRIES; attempt++) {
    await acquireRpcSlot();
    const startedAt = Date.now();
    const ts = new Date(startedAt).toISOString();

    try {
      const res = await fetch(rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: payload,
        signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
      });
      const status = res.status;
      const rawText = await res.text();
      const ms = Date.now() - startedAt;

      if (status >= 200 && status < 300) {
        let parsed: SolanaRpcResponse;
        try {
          parsed = JSON.parse(rawText) as SolanaRpcResponse;
        } catch (err) {
          const msg = err instanceof Error ? `JSON parse error: ${err.message}` : "JSON parse error";
          recordRequest({ ts, url: logUrl, status, ms, error: msg });
          lastError = msg;
          break;
        }

        if (parsed.error) {
          const msg = `RPC ${parsed.error.code ?? ""}: ${parsed.error.message ?? "error"}`.trim();
          recordRequest({ ts, url: logUrl, status, ms, error: msg });
          lastError = msg;
          if (attempt < RPC_MAX_TRIES) {
            await sleep(1_500 * attempt);
            continue;
          }
          break;
        }

        recordRequest({ ts, url: logUrl, status, ms });
        const value = parsed.result?.value ?? null;
        if (!value) {
          return {
            owner: null,
            program: null,
            supply: null,
            decimals: null,
            mintAuthority: null,
            freezeAuthority: null,
            error: "account_not_found",
          };
        }

        const owner = typeof value.owner === "string" ? value.owner : null;
        const program: "spl-token" | "token-2022" | "other" | null =
          owner === SPL_TOKEN_PROGRAM
            ? "spl-token"
            : owner === TOKEN_2022_PROGRAM
              ? "token-2022"
              : owner !== null
                ? "other"
                : null;
        const info = value.data?.parsed?.info;

        return {
          owner,
          program,
          supply: info?.supply !== undefined && info?.supply !== null ? String(info.supply) : null,
          decimals: typeof info?.decimals === "number" && Number.isFinite(info.decimals) ? info.decimals : null,
          mintAuthority: typeof info?.mintAuthority === "string" ? info.mintAuthority : null,
          freezeAuthority: typeof info?.freezeAuthority === "string" ? info.freezeAuthority : null,
        };
      }

      const errMsg = `HTTP ${status}`;
      recordRequest({ ts, url: logUrl, status, ms, error: errMsg });
      lastError = errMsg;
      if ((status === 429 || status >= 500) && attempt < RPC_MAX_TRIES) {
        const delayMs = status === 429 ? 3_000 * attempt : 1_500 * Math.pow(2, attempt - 1);
        await sleep(delayMs);
        continue;
      }
      break;
    } catch (err) {
      const ms = Date.now() - startedAt;
      const errMsg = err instanceof Error ? err.message : String(err);
      recordRequest({ ts, url: logUrl, status: 0, ms, error: errMsg });
      lastError = errMsg;
      if (attempt < RPC_MAX_TRIES) {
        await sleep(1_500 * Math.pow(2, attempt - 1));
        continue;
      }
    }
  }

  return {
    owner: null,
    program: null,
    supply: null,
    decimals: null,
    mintAuthority: null,
    freezeAuthority: null,
    error: lastError,
  };
}

async function loadNetworkMap(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  map.set("solana", "solana");

  for (let page = 1; page <= 10; page++) {
    const res = await cgGet<NetworksResponse>(`/onchain/networks?page=${page}`);
    if (res.status !== 200 || !res.body || !Array.isArray(res.body.data)) {
      throw new Error(`Failed to load /onchain/networks?page=${page}: status=${res.status} error=${res.error ?? ""}`);
    }
    for (const item of res.body.data) {
      const netId = item.id?.trim();
      const apId = item.attributes?.coingecko_asset_platform_id?.trim();
      if (netId && apId && !map.has(apId)) {
        map.set(apId, netId);
      }
    }
    const hasNext = Boolean(res.body.links?.next);
    if (!hasNext && (page >= 3 || res.body.data.length < 100)) {
      break;
    }
  }

  return map;
}

function batchIds(ids: string[], maxCount: number, maxQueryChars: number): string[][] {
  const batches: string[][] = [];
  let current: string[] = [];
  let currentChars = 0;

  for (const id of ids) {
    const encodedLen = encodeURIComponent(id).length + 1;
    if (current.length > 0 && (current.length >= maxCount || currentChars + encodedLen > maxQueryChars)) {
      batches.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(id);
    currentChars += encodedLen;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

function parseTopPool(included: OnchainPoolResource[] | undefined): { poolCount: number; topPool: TopPoolInfo | null } {
  const pools = (included ?? []).filter((p) => p && p.type === "pool" && p.attributes?.address);
  if (pools.length === 0) {
    return { poolCount: 0, topPool: null };
  }

  let best = pools[0];
  let bestReserve = parseNum(best.attributes?.reserve_in_usd) ?? -1;

  for (let i = 1; i < pools.length; i++) {
    const r = parseNum(pools[i].attributes?.reserve_in_usd) ?? -1;
    if (r > bestReserve) {
      best = pools[i];
      bestReserve = r;
    }
  }

  return {
    poolCount: pools.length,
    topPool: {
      address: best.attributes!.address!,
      name: best.attributes?.name ?? "",
      reserveUsd: parseNum(best.attributes?.reserve_in_usd),
      volume24hUsd: parseNum(best.attributes?.volume_usd?.h24),
      createdAt: best.attributes?.pool_created_at ?? null,
    },
  };
}

function parseHoldersList(raw: Array<[string, number | string]> | undefined): Array<[string, number]> {
  if (!Array.isArray(raw)) return [];
  const points: Array<[string, number]> = [];
  for (const row of raw) {
    if (!Array.isArray(row) || row.length < 2) continue;
    const ts = typeof row[0] === "string" ? row[0] : "";
    const count = Number(row[1]);
    if (ts && Number.isFinite(count)) {
      points.push([ts, count]);
    }
  }
  points.sort((a, b) => Date.parse(a[0]) - Date.parse(b[0]));
  return points;
}

function sideFailureReasons(side: SideResult): string[] {
  const out: string[] = [];
  if (side.tokenStatus !== 200) {
    out.push(`${side.network}:tokenStatus=${side.tokenStatus ?? "null"}`);
    return out;
  }
  if (!side.topPool) {
    out.push(`${side.network}:noTopPool`);
  } else if (side.topPool.reserveUsd === null || side.topPool.reserveUsd < CRITERIA.minTopPoolReserveUsd) {
    const r = side.topPool.reserveUsd === null ? "null" : String(Math.round(side.topPool.reserveUsd));
    out.push(`${side.network}:lowReserve(${r})`);
  }
  if (side.holders.points < CRITERIA.minHolderPoints) {
    const st = side.holders.status !== 200 ? `,status=${side.holders.status ?? "null"}` : "";
    out.push(`${side.network}:lowHolders(${side.holders.points}${st})`);
  }
  if (side.poolOhlcv.candles < CRITERIA.minDailyCandles) {
    const st = side.poolOhlcv.status !== 200 ? `,status=${side.poolOhlcv.status ?? "null"}` : "";
    out.push(`${side.network}:lowPoolOhlcv(${side.poolOhlcv.candles}${st})`);
  }
  return out;
}

function emptyRpc(): SolanaRpcInfo {
  return {
    owner: null,
    program: null,
    supply: null,
    decimals: null,
    mintAuthority: null,
    freezeAuthority: null,
  };
}

async function probeCoin(
  candidate: MarketItem,
  networkMap: Map<string, string>,
): Promise<CoinResult> {
  const detailPath = `/coins/${encodeURIComponent(candidate.id)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`;
  const detailRes = await cgGet<CoinDetailResponse>(detailPath);

  if (detailRes.status !== 200 || !detailRes.body) {
    return {
      id: candidate.id,
      symbol: candidate.symbol,
      name: candidate.name,
      marketCapUsd: candidate.market_cap,
      homePlatform: null,
      qualified: false,
      reasons: [`coinDetailError:${detailRes.status}`],
      altSolanaMint: null,
      solanaRpc: emptyRpc(),
      sides: [],
    };
  }

  const rawHome = detailRes.body.asset_platform_id?.trim() ?? "";
  const homePlatform = rawHome.length > 0 ? rawHome : null;
  const detailPlatforms = detailRes.body.detail_platforms ?? {};

  const mappedPlatforms: Array<{ platform: string; network: string; address: string; isSolana: boolean }> = [];
  for (const [platform, info] of Object.entries(detailPlatforms)) {
    const address = info?.contract_address?.trim() ?? "";
    if (!address) continue;
    const network = networkMap.get(platform);
    if (!network) continue;
    mappedPlatforms.push({
      platform,
      network,
      address,
      isSolana: platform === "solana",
    });
  }

  const solanaEntry = mappedPlatforms.find((p) => p.isSolana);
  if (!solanaEntry) {
    return {
      id: candidate.id,
      symbol: candidate.symbol,
      name: candidate.name,
      marketCapUsd: candidate.market_cap,
      homePlatform,
      qualified: false,
      reasons: ["noSolanaInDetail"],
      altSolanaMint: null,
      solanaRpc: emptyRpc(),
      sides: [],
    };
  }

  // Start Solana RPC in parallel with token fetches
  const rpcPromise = fetchSolanaAccountInfo(solanaEntry.address);

  // Fetch token endpoint for Solana and every other mapped platform
  const sides: SideResult[] = await Promise.all(
    mappedPlatforms.map(async (entry): Promise<SideResult> => {
      const tokenPath = `/onchain/networks/${encodeURIComponent(entry.network)}/tokens/${encodeURIComponent(entry.address)}?include=top_pools`;
      const res = await cgGet<OnchainTokenResponse>(tokenPath);
      const attrs = res.body?.data?.attributes;
      const { poolCount, topPool } = res.status === 200 ? parseTopPool(res.body?.included) : { poolCount: 0, topPool: null };

      return {
        platform: entry.platform,
        network: entry.network,
        address: entry.address,
        isSolana: entry.isSolana,
        fetched: false,
        tokenStatus: res.status,
        totalReserveUsd: res.status === 200 ? parseNum(attrs?.total_reserve_in_usd) : null,
        volume24hUsd: res.status === 200 ? parseNum(attrs?.volume_usd?.h24) : null,
        topPool,
        poolCount,
        holders: { status: null, points: 0, first: null, last: null },
        tokenOhlcv: { status: null, candles: 0 },
        poolOhlcv: { status: null, candles: 0 },
        qualifies: false,
      };
    }),
  );

  const solanaSide = sides.find((s) => s.isSolana)!;
  const otherSides = sides
    .filter((s) => !s.isSolana)
    .sort((a, b) => {
      const aTotal = a.totalReserveUsd ?? -1;
      const bTotal = b.totalReserveUsd ?? -1;
      if (bTotal !== aTotal) return bTotal - aTotal;
      const aTop = a.topPool?.reserveUsd ?? -1;
      const bTop = b.topPool?.reserveUsd ?? -1;
      if (bTop !== aTop) return bTop - aTop;
      return a.platform.localeCompare(b.platform);
    });

  // Order sides: Solana first, then non-Solana sorted by reserve descending
  const orderedSides = [solanaSide, ...otherSides];

  solanaSide.fetched = true;
  for (const s of otherSides.slice(0, MAX_OTHER_SIDES)) {
    s.fetched = true;
  }

  const chosenSides = orderedSides.filter((s) => s.fetched);

  // Fetch holders_chart, token OHLCV, and top-pool OHLCV for chosen <= 4 sides, plus Solana alt-mint search
  const altSearchPromise = (async (): Promise<{
    altSolanaMint: { address: string; reserveUsd: number } | null;
    altSearchError?: string;
  }> => {
    const query = candidate.symbol.trim();
    if (!query) return { altSolanaMint: null };
    const searchPath = `/onchain/search/pools?query=${encodeURIComponent(query)}&network=solana&page=1`;
    const searchRes = await cgGet<SearchPoolsResponse>(searchPath);
    if (searchRes.status !== 200 || !searchRes.body || !Array.isArray(searchRes.body.data)) {
      return {
        altSolanaMint: null,
        altSearchError: `status=${searchRes.status}${searchRes.error ? ` ${searchRes.error}` : ""}`,
      };
    }

    const baselineReserve = solanaSide.topPool?.reserveUsd ?? 0;
    let bestAlt: { address: string; reserveUsd: number } | null = null;

    for (const pool of searchRes.body.data) {
      const baseId = pool.relationships?.base_token?.data?.id;
      if (typeof baseId !== "string" || !baseId.startsWith("solana_")) continue;
      const baseAddr = baseId.slice("solana_".length);
      if (!baseAddr || baseAddr === solanaSide.address) continue;
      const resUsd = parseNum(pool.attributes?.reserve_in_usd);
      if (resUsd === null || resUsd <= baselineReserve) continue;
      if (!bestAlt || resUsd > bestAlt.reserveUsd) {
        bestAlt = { address: baseAddr, reserveUsd: resUsd };
      }
    }

    return { altSolanaMint: bestAlt };
  })();

  await Promise.all([
    ...chosenSides.map(async (side) => {
      if (side.tokenStatus !== 200) return;
      const netEnc = encodeURIComponent(side.network);
      const addrEnc = encodeURIComponent(side.address);

      const holdersPromise = cgGet<HoldersChartResponse>(
        `/onchain/networks/${netEnc}/tokens/${addrEnc}/holders_chart?days=max`,
      );
      const tokenOhlcvPromise = cgGet<OhlcvResponse>(
        `/onchain/networks/${netEnc}/tokens/${addrEnc}/ohlcv/day?limit=90`,
      );
      const poolOhlcvPromise = side.topPool?.address
        ? cgGet<OhlcvResponse>(
            `/onchain/networks/${netEnc}/pools/${encodeURIComponent(side.topPool.address)}/ohlcv/day?limit=90`,
          )
        : Promise.resolve(null);

      const [holdersRes, tokenOhlcvRes, poolOhlcvRes] = await Promise.all([
        holdersPromise,
        tokenOhlcvPromise,
        poolOhlcvPromise,
      ]);

      const parsedHolders = holdersRes.status === 200
        ? parseHoldersList(holdersRes.body?.data?.attributes?.token_holders_list)
        : [];
      side.holders = {
        status: holdersRes.status,
        points: parsedHolders.length,
        first: parsedHolders.length > 0 ? parsedHolders[0] : null,
        last: parsedHolders.length > 0 ? parsedHolders[parsedHolders.length - 1] : null,
      };

      const tokenCandles = tokenOhlcvRes.status === 200 && Array.isArray(tokenOhlcvRes.body?.data?.attributes?.ohlcv_list)
        ? tokenOhlcvRes.body.data.attributes.ohlcv_list.length
        : 0;
      side.tokenOhlcv = {
        status: tokenOhlcvRes.status,
        candles: tokenCandles,
      };

      if (poolOhlcvRes) {
        const poolCandles = poolOhlcvRes.status === 200 && Array.isArray(poolOhlcvRes.body?.data?.attributes?.ohlcv_list)
          ? poolOhlcvRes.body.data.attributes.ohlcv_list.length
          : 0;
        side.poolOhlcv = {
          status: poolOhlcvRes.status,
          candles: poolCandles,
        };
      }

      side.qualifies =
        side.tokenStatus === 200 &&
        side.topPool !== null &&
        side.topPool.reserveUsd !== null &&
        side.topPool.reserveUsd >= CRITERIA.minTopPoolReserveUsd &&
        side.holders.points >= CRITERIA.minHolderPoints &&
        side.poolOhlcv.candles >= CRITERIA.minDailyCandles;
    }),
    rpcPromise,
    altSearchPromise,
  ]);

  const solanaRpc = await rpcPromise;
  const altResult = await altSearchPromise;

  const solanaQualifies = solanaSide.qualifies;
  const otherQualifies = otherSides.some((s) => s.qualifies);
  const qualified = solanaQualifies && otherQualifies;

  const reasons: string[] = [];
  if (!qualified) {
    if (!solanaQualifies) {
      reasons.push(...sideFailureReasons(solanaSide));
    }
    if (!otherQualifies) {
      const fetchedOthers = otherSides.filter((s) => s.fetched);
      if (fetchedOthers.length === 0) {
        reasons.push("noOtherMappedPlatform");
      } else {
        for (const s of fetchedOthers) {
          reasons.push(...sideFailureReasons(s));
        }
      }
    }
  }

  const coinResult: CoinResult = {
    id: candidate.id,
    symbol: candidate.symbol,
    name: candidate.name,
    marketCapUsd: candidate.market_cap,
    homePlatform,
    qualified,
    reasons,
    altSolanaMint: altResult.altSolanaMint,
    solanaRpc,
    sides: orderedSides,
  };
  if (altResult.altSearchError) {
    coinResult.altSearchError = altResult.altSearchError;
  }

  return coinResult;
}

function holderDepthDays(side: SideResult): number | null {
  if (side.holders.points < 2 || !side.holders.first || !side.holders.last) return null;
  const t0 = Date.parse(side.holders.first[0]);
  const t1 = Date.parse(side.holders.last[0]);
  if (!Number.isFinite(t0) || !Number.isFinite(t1) || t1 < t0) return null;
  return (t1 - t0) / 86_400_000;
}

function formatDays(days: number | null): string {
  if (days === null || !Number.isFinite(days)) return "n/a";
  const rounded = Math.round(days * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}d` : `${rounded.toFixed(1)}d`;
}

function formatUsd(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "n/a";
  return `$${val.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

function formatInt(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "n/a";
  return Math.round(val).toLocaleString("en-US");
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function escapeMd(s: string): string {
  return s.replaceAll("|", "\\|").replaceAll("\n", " ");
}

function normalizeEndpoint(url: string): string {
  if (url.startsWith("solana-rpc:getAccountInfo/")) return "POST solana-rpc:getAccountInfo";
  const pathOnly = url.split("?")[0];
  if (pathOnly === "/onchain/networks") return "GET /onchain/networks";
  if (pathOnly === "/coins/list") return "GET /coins/list";
  if (pathOnly === "/coins/markets") return "GET /coins/markets";
  if (pathOnly === "/onchain/search/pools") return "GET /onchain/search/pools";
  if (/^\/coins\/[^/]+$/.test(pathOnly)) return "GET /coins/{id}";
  if (/^\/onchain\/networks\/[^/]+\/tokens\/[^/]+\/holders_chart$/.test(pathOnly)) {
    return "GET /onchain/networks/{net}/tokens/{addr}/holders_chart";
  }
  if (/^\/onchain\/networks\/[^/]+\/tokens\/[^/]+\/ohlcv\/day$/.test(pathOnly)) {
    return "GET /onchain/networks/{net}/tokens/{addr}/ohlcv/day";
  }
  if (/^\/onchain\/networks\/[^/]+\/tokens\/[^/]+$/.test(pathOnly)) {
    return "GET /onchain/networks/{net}/tokens/{addr}";
  }
  if (/^\/onchain\/networks\/[^/]+\/pools\/[^/]+\/ohlcv\/day$/.test(pathOnly)) {
    return "GET /onchain/networks/{net}/pools/{pool}/ohlcv/day";
  }
  return `GET ${pathOnly}`;
}

function buildSummaryMarkdown(result: ProbeResult, logs: readonly RequestLogEntry[]): string {
  const lines: string[] = [];
  const { counts, criteria } = result;

  lines.push("# ChainGravity Day-1 Cross-Chain Data Probe Summary");
  lines.push("");
  lines.push(`- **Generated at:** ${result.generatedAt}`);
  lines.push(
    `- **Gate result:** **${result.gatePassed ? "PASS" : "FAIL"}** (${counts.qualified} / ${criteria.minQualifyingCoins} required qualifying coins)`,
  );
  lines.push(
    `- **Pass criteria (per side):** token HTTP 200, top pool reserve >= ${formatUsd(criteria.minTopPoolReserveUsd)}, holders_chart >= ${criteria.minHolderPoints} points, top-pool daily OHLCV >= ${criteria.minDailyCandles} candles. Coin qualifies if Solana side + >=1 non-Solana side qualify.`,
  );
  lines.push("");

  lines.push("## Counts");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("| --- | ---: |");
  lines.push(`| Candidates (Solana + >=1 mapped chain) | ${counts.candidates} |`);
  lines.push(`| Probed (top by market cap) | ${counts.probed} |`);
  lines.push(`| Qualified coins | ${counts.qualified} |`);
  lines.push(`| Qualified (home platform != solana) | ${counts.qualifiedHomeNotSolana} |`);
  lines.push(`| Qualified (home platform == solana) | ${counts.qualifiedHomeSolana} |`);
  lines.push(`| Qualified (home platform == null) | ${counts.qualifiedHomeNull} |`);
  lines.push(`| Total API + RPC calls | ${counts.calls} |`);
  lines.push(`| Failed calls | ${counts.failedCalls} |`);
  lines.push("");

  const qualifiedCoins = result.coins.filter((c) => c.qualified);
  lines.push(`## Qualified Coins (${qualifiedCoins.length})`);
  lines.push("");
  if (qualifiedCoins.length === 0) {
    lines.push("None.");
  } else {
    lines.push(
      "| Symbol | Home Platform | Solana Top-Pool Reserve | Best Other Chain (Top-Pool Reserve) | Solana Share (Fetched Total Reserve) | Solana Holders (Last) | Best Other Holders (Last) | Holders Chart Depth (Days / Side) |",
    );
    lines.push("| --- | --- | ---: | --- | ---: | ---: | ---: | --- |");

    for (const coin of qualifiedCoins) {
      const solSide = coin.sides.find((s) => s.isSolana);
      const qualifyingOthers = coin.sides
        .filter((s) => !s.isSolana && s.qualifies)
        .sort((a, b) => (b.topPool?.reserveUsd ?? -1) - (a.topPool?.reserveUsd ?? -1));
      const bestOther = qualifyingOthers[0] ?? null;

      const fetchedSides = coin.sides.filter((s) => s.fetched);
      const totalFetchedReserve = fetchedSides.reduce((acc, s) => acc + (s.totalReserveUsd ?? 0), 0);
      const solShare =
        solSide && solSide.totalReserveUsd !== null && totalFetchedReserve > 0
          ? `${((solSide.totalReserveUsd / totalFetchedReserve) * 100).toFixed(2)}%`
          : "n/a";

      const depthPerSide = fetchedSides
        .map((s) => `${s.network}: ${formatDays(holderDepthDays(s))}`)
        .join(", ");

      const bestOtherStr = bestOther
        ? `${bestOther.network} (${formatUsd(bestOther.topPool?.reserveUsd)})`
        : "n/a";

      lines.push(
        `| ${escapeMd(coin.symbol.toUpperCase())} | ${escapeMd(coin.homePlatform ?? "n/a")} | ${formatUsd(solSide?.topPool?.reserveUsd)} | ${escapeMd(bestOtherStr)} | ${solShare} | ${formatInt(solSide?.holders.last?.[1])} | ${formatInt(bestOther?.holders.last?.[1])} | ${escapeMd(depthPerSide || "n/a")} |`,
      );
    }
  }
  lines.push("");

  const nonQualifiedCoins = result.coins.filter((c) => !c.qualified);
  lines.push(`## Non-Qualified Coins (${nonQualifiedCoins.length})`);
  lines.push("");
  if (nonQualifiedCoins.length === 0) {
    lines.push("None.");
  } else {
    lines.push("| Symbol | Coin ID | Home Platform | Market Cap | Main Reason |");
    lines.push("| --- | --- | --- | ---: | --- |");
    for (const coin of nonQualifiedCoins) {
      const mainReason = coin.reasons.length > 0 ? coin.reasons.join("; ") : "n/a";
      lines.push(
        `| ${escapeMd(coin.symbol.toUpperCase())} | ${escapeMd(coin.id)} | ${escapeMd(coin.homePlatform ?? "n/a")} | ${formatUsd(coin.marketCapUsd)} | ${escapeMd(mainReason)} |`,
      );
    }
  }
  lines.push("");

  // Holders chart depth stats per network
  const depthByNetwork = new Map<string, number[]>();
  const fetchedSidesCountByNetwork = new Map<string, number>();
  for (const coin of result.coins) {
    for (const side of coin.sides) {
      if (!side.fetched) continue;
      fetchedSidesCountByNetwork.set(side.network, (fetchedSidesCountByNetwork.get(side.network) ?? 0) + 1);
      const d = holderDepthDays(side);
      if (d !== null) {
        const arr = depthByNetwork.get(side.network) ?? [];
        arr.push(d);
        depthByNetwork.set(side.network, arr);
      }
    }
  }

  lines.push("## Holders Chart Depth Stats per Network");
  lines.push("");
  lines.push("| Network | Fetched Sides | Sides w/ >=2 Points | Min Days | Median Days | Max Days |");
  lines.push("| --- | ---: | ---: | ---: | ---: | ---: |");
  const allNetworks = [...fetchedSidesCountByNetwork.keys()].sort(
    (a, b) => (fetchedSidesCountByNetwork.get(b) ?? 0) - (fetchedSidesCountByNetwork.get(a) ?? 0),
  );
  for (const net of allNetworks) {
    const fetchedCount = fetchedSidesCountByNetwork.get(net) ?? 0;
    const vals = depthByNetwork.get(net) ?? [];
    const minVal = vals.length > 0 ? Math.min(...vals) : null;
    const medVal = median(vals);
    const maxVal = vals.length > 0 ? Math.max(...vals) : null;
    lines.push(
      `| ${escapeMd(net)} | ${fetchedCount} | ${vals.length} | ${formatDays(minVal)} | ${formatDays(medVal)} | ${formatDays(maxVal)} |`,
    );
  }
  lines.push("");

  // Token-level vs pool-level OHLCV availability
  let fetchedToken200 = 0;
  let tokenGe1 = 0;
  let tokenGe30 = 0;
  let poolGe1 = 0;
  let poolGe30 = 0;
  let bothGe30 = 0;
  let onlyTokenGe30 = 0;
  let onlyPoolGe30 = 0;
  let neitherGe30 = 0;

  for (const coin of result.coins) {
    for (const side of coin.sides) {
      if (!side.fetched || side.tokenStatus !== 200) continue;
      fetchedToken200++;
      const t1 = side.tokenOhlcv.candles >= 1;
      const t30 = side.tokenOhlcv.candles >= CRITERIA.minDailyCandles;
      const p1 = side.poolOhlcv.candles >= 1;
      const p30 = side.poolOhlcv.candles >= CRITERIA.minDailyCandles;
      if (t1) tokenGe1++;
      if (t30) tokenGe30++;
      if (p1) poolGe1++;
      if (p30) poolGe30++;
      if (t30 && p30) bothGe30++;
      else if (t30 && !p30) onlyTokenGe30++;
      else if (!t30 && p30) onlyPoolGe30++;
      else neitherGe30++;
    }
  }

  lines.push("## Token-Level vs Pool-Level Daily OHLCV Availability");
  lines.push("");
  lines.push(`Across **${fetchedToken200}** fetched sides with token HTTP 200:`);
  lines.push("");
  lines.push("| Metric | Count |");
  lines.push("| --- | ---: |");
  lines.push(`| Token OHLCV >= 1 candle | ${tokenGe1} |`);
  lines.push(`| Token OHLCV >= ${criteria.minDailyCandles} candles | ${tokenGe30} |`);
  lines.push(`| Top-pool OHLCV >= 1 candle | ${poolGe1} |`);
  lines.push(`| Top-pool OHLCV >= ${criteria.minDailyCandles} candles | ${poolGe30} |`);
  lines.push(`| Both >= ${criteria.minDailyCandles} candles | ${bothGe30} |`);
  lines.push(`| Only token OHLCV >= ${criteria.minDailyCandles} candles | ${onlyTokenGe30} |`);
  lines.push(`| Only pool OHLCV >= ${criteria.minDailyCandles} candles | ${onlyPoolGe30} |`);
  lines.push(`| Neither >= ${criteria.minDailyCandles} candles | ${neitherGe30} |`);
  lines.push("");

  // altSolanaMint hits
  const altHits = result.coins.filter((c) => c.altSolanaMint !== null);
  const altHitsQualified = altHits.filter((c) => c.qualified);
  const altErrors = result.coins.filter((c) => c.altSearchError !== undefined);
  lines.push("## Liquidity-Mint Sanity Check (`altSolanaMint`)");
  lines.push("");
  lines.push(`- **Total \`altSolanaMint\` hits:** ${altHits.length} (out of ${counts.probed} probed coins)`);
  lines.push(`- **Hits among qualified coins:** ${altHitsQualified.length}`);
  lines.push(`- **Search errors:** ${altErrors.length}`);
  lines.push("");
  if (altHits.length > 0) {
    lines.push("| Symbol | Coin ID | Qualified | Detail Mint Top-Pool Reserve | Alt Mint | Alt Pool Reserve |");
    lines.push("| --- | --- | --- | ---: | --- | ---: |");
    const sortedHits = [...altHits].sort(
      (a, b) => (b.altSolanaMint?.reserveUsd ?? 0) - (a.altSolanaMint?.reserveUsd ?? 0),
    );
    for (const coin of sortedHits) {
      const solSide = coin.sides.find((s) => s.isSolana);
      lines.push(
        `| ${escapeMd(coin.symbol.toUpperCase())} | ${escapeMd(coin.id)} | ${coin.qualified ? "yes" : "no"} | ${formatUsd(solSide?.topPool?.reserveUsd)} | \`${coin.altSolanaMint!.address}\` | ${formatUsd(coin.altSolanaMint!.reserveUsd)} |`,
      );
    }
    lines.push("");
  }

  // Failed calls grouped by endpoint and status
  const failedGroups = new Map<string, { endpoint: string; status: number; count: number }>();
  for (const entry of logs) {
    const failed = entry.status < 200 || entry.status >= 300 || Boolean(entry.error);
    if (!failed) continue;
    const endpoint = normalizeEndpoint(entry.url);
    const key = `${endpoint}::${entry.status}`;
    const existing = failedGroups.get(key);
    if (existing) {
      existing.count++;
    } else {
      failedGroups.set(key, { endpoint, status: entry.status, count: 1 });
    }
  }

  lines.push("## Failed Calls Grouped by Endpoint and Status");
  lines.push("");
  if (failedGroups.size === 0) {
    lines.push("No failed calls.");
  } else {
    lines.push("| Endpoint | Status | Count |");
    lines.push("| --- | ---: | ---: |");
    const sortedFailed = [...failedGroups.values()].sort(
      (a, b) => b.count - a.count || a.endpoint.localeCompare(b.endpoint) || a.status - b.status,
    );
    for (const row of sortedFailed) {
      lines.push(`| \`${row.endpoint}\` | ${row.status} | ${row.count} |`);
    }
  }
  lines.push("");

  return lines.join("\n");
}

async function main(): Promise<void> {
  loadEnvIfNeeded();
  const startedAt = Date.now();

  console.log("[probe] Step 1: Loading onchain network map...");
  const networkMap = await loadNetworkMap();
  console.log(`[probe] Loaded ${networkMap.size} asset_platform -> onchain network mappings.`);

  console.log("[probe] Step 2: Fetching /coins/list?include_platform=true...");
  const listRes = await cgGet<CoinListItem[]>("/coins/list?include_platform=true");
  if (listRes.status !== 200 || !Array.isArray(listRes.body)) {
    throw new Error(`Failed /coins/list: status=${listRes.status} error=${listRes.error ?? ""}`);
  }

  const candidates = listRes.body.filter((coin) => {
    const platforms = coin.platforms;
    if (!platforms || typeof platforms !== "object") return false;
    const solAddr = platforms["solana"]?.trim() ?? "";
    if (!solAddr) return false;
    for (const [plat, addr] of Object.entries(platforms)) {
      if (plat === "solana") continue;
      if (addr && addr.trim().length > 0 && networkMap.has(plat)) {
        return true;
      }
    }
    return false;
  });
  console.log(`[probe] Found ${candidates.length} candidates (Solana + >=1 mapped other chain).`);

  console.log("[probe] Step 3: Ranking candidates by market cap via /coins/markets...");
  const idBatches = batchIds(
    candidates.map((c) => c.id),
    100,
    1800,
  );
  console.log(`[probe] Fetching ${idBatches.length} /coins/markets batches...`);

  const marketById = new Map<string, MarketItem>();
  await mapLimit(idBatches, COIN_CONCURRENCY, async (batch) => {
    const path = `/coins/markets?vs_currency=usd&ids=${batch.map(encodeURIComponent).join(",")}&per_page=250`;
    const res = await cgGet<MarketItem[]>(path);
    if (res.status === 200 && Array.isArray(res.body)) {
      for (const item of res.body) {
        if (item && typeof item.id === "string" && !marketById.has(item.id)) {
          marketById.set(item.id, item);
        }
      }
    }
  });

  const ranked = [...marketById.values()]
    .filter((m) => typeof m.market_cap === "number" && Number.isFinite(m.market_cap))
    .sort((a, b) => (b.market_cap! - a.market_cap!) || a.id.localeCompare(b.id))
    .slice(0, TOP_COINS_LIMIT);

  console.log(`[probe] Selected top ${ranked.length} coins with non-null market cap.`);

  console.log("[probe] Steps 4-7: Probing coins (detail, token pools, holders, OHLCV, Solana RPC, alt-mint search)...");
  let completed = 0;
  const coins = await mapLimit(ranked, COIN_CONCURRENCY, async (item) => {
    const res = await probeCoin(item, networkMap);
    completed++;
    if (completed % 15 === 0 || completed === ranked.length) {
      const elapsedSec = Math.round((Date.now() - startedAt) / 1000);
      console.log(
        `[probe] Progress: ${completed}/${ranked.length} coins (${getRequestLogs().length} calls, ${elapsedSec}s elapsed)`,
      );
    }
    return res;
  });

  const logs = getRequestLogs();
  const failedCalls = logs.filter((r) => r.status < 200 || r.status >= 300 || Boolean(r.error)).length;

  let qualified = 0;
  let qualifiedHomeNotSolana = 0;
  let qualifiedHomeSolana = 0;
  let qualifiedHomeNull = 0;

  for (const c of coins) {
    if (!c.qualified) continue;
    qualified++;
    if (c.homePlatform === null) qualifiedHomeNull++;
    else if (c.homePlatform === "solana") qualifiedHomeSolana++;
    else qualifiedHomeNotSolana++;
  }

  const counts: ProbeCounts = {
    candidates: candidates.length,
    probed: coins.length,
    qualified,
    qualifiedHomeNotSolana,
    qualifiedHomeSolana,
    qualifiedHomeNull,
    calls: logs.length,
    failedCalls,
  };

  const result: ProbeResult = {
    generatedAt: new Date().toISOString(),
    criteria: { ...CRITERIA },
    counts,
    gatePassed: qualified >= CRITERIA.minQualifyingCoins,
    coins,
  };

  const outDir = resolve("data/probe");
  const resultPath = resolve(outDir, "probe-result.json");
  const requestsPath = resolve(outDir, "requests.jsonl");
  const summaryPath = resolve(outDir, "summary.md");

  await mkdir(dirname(resultPath), { recursive: true });
  await writeFile(resultPath, JSON.stringify(result, null, 2) + "\n", "utf8");
  await writeRequestLogs(requestsPath);
  const summaryMd = buildSummaryMarkdown(result, logs);
  await writeFile(summaryPath, summaryMd, "utf8");

  const totalSec = Math.round((Date.now() - startedAt) / 1000);
  console.log(
    `[probe] Done in ${totalSec}s. Gate: ${result.gatePassed ? "PASS" : "FAIL"}. Counts: ${JSON.stringify(counts)}`,
  );
}

main().catch((err) => {
  console.error("[probe] Fatal error:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
