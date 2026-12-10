import { mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type {
  ChainSide,
  HolderStats,
  Iso,
  Point,
  SnapshotIndex,
  SourceRef,
  Thresholds,
  TokenReport,
  TokenSummary,
} from "../types";
import { SolanaRpcClient, checkSolanaMint } from "../solana/rpc";
import type { RpcRequestLog } from "../solana/rpc";
import { CoingeckoClient } from "./cg";
import type { CgRequestLog } from "./cg";
import { DEFAULT_THRESHOLDS, UNIVERSE_RULE } from "./constants";
import { classifyGroup } from "./group";
import { hashReport } from "./hash";
import { computeHeadline, computeRegimeCounts } from "./headline";
import { buildHolderStats } from "./holders";
import { computeMetrics } from "./metrics";
import { resolveOrigin } from "./origin";
import { classifyRegime } from "./regime";

const MAX_SERIES_SIDES = 8;
const COIN_CONCURRENCY = 6;

export type RequestLogEntry = CgRequestLog | RpcRequestLog;

export interface NetworkInfo {
  network: string;
  networkName: string;
}

export interface MarketSnapshot {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  current_price: number | null;
  market_cap: number | null;
  market_cap_rank: number | null;
}

export interface PipelineContext {
  cg: CoingeckoClient;
  rpc: SolanaRpcClient;
  thresholds: Thresholds;
  /** Map from Coingecko asset_platform_id -> onchain network info */
  networkMap: Map<string, NetworkInfo>;
  /** Optional pre-fetched /coins/markets cache keyed by coin id */
  marketsById: Map<string, MarketSnapshot>;
  requestLogs: RequestLogEntry[];
}

interface NetworksResponse {
  data?: Array<{
    id?: string;
    attributes?: {
      name?: string;
      coingecko_asset_platform_id?: string | null;
    };
  }>;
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

interface CoinDetailResponse {
  id?: string;
  symbol?: string;
  name?: string;
  image?: {
    large?: string | null;
    small?: string | null;
    thumb?: string | null;
  };
  asset_platform_id?: string | null;
  categories?: Array<string | null>;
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
    pool_created_at?: string | null;
  };
  relationships?: {
    dex?: {
      data?: {
        id?: string;
      } | null;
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
    };
    relationships?: {
      top_pools?: {
        data?: Array<{ id?: string; type?: string }>;
      };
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

function parseNum(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function isUsableContractAddress(address: string | null | undefined): boolean {
  if (!address) return false;
  const trimmed = address.trim();
  if (!trimmed) return false;
  if (/\s/.test(trimmed)) return false;
  if (trimmed.includes("%")) return false;
  if (trimmed.toLowerCase().startsWith("asset_registry")) return false;
  if (/^https?:\/\//i.test(trimmed)) return false;
  return true;
}

function batchIds(
  ids: readonly string[],
  maxCount: number,
  maxQueryChars: number,
): string[][] {
  const batches: string[][] = [];
  let current: string[] = [];
  let currentChars = 0;

  for (const id of ids) {
    const encodedLen = encodeURIComponent(id).length + 1;
    if (
      current.length > 0 &&
      (current.length >= maxCount || currentChars + encodedLen > maxQueryChars)
    ) {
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

  const count = Math.min(limit, items.length);
  const workers = Array.from({ length: count }, () => worker());
  await Promise.all(workers);
  return results;
}

export function createPipelineContext(
  options: {
    thresholds?: Thresholds;
    apiKey?: string;
    rpcUrl?: string;
  } = {},
): PipelineContext {
  const requestLogs: RequestLogEntry[] = [];
  const cg = new CoingeckoClient({
    apiKey: options.apiKey,
    onLog: (entry) => requestLogs.push(entry),
  });
  const rpc = new SolanaRpcClient({
    rpcUrl: options.rpcUrl,
    onLog: (entry) => requestLogs.push(entry),
  });

  return {
    cg,
    rpc,
    thresholds: options.thresholds ?? DEFAULT_THRESHOLDS,
    networkMap: new Map(),
    marketsById: new Map(),
    requestLogs,
  };
}

export async function loadNetworkMap(
  cg: CoingeckoClient,
): Promise<Map<string, NetworkInfo>> {
  const map = new Map<string, NetworkInfo>();

  for (let page = 1; page <= 10; page++) {
    const res = await cg.get<NetworksResponse>(`/onchain/networks?page=${page}`);
    if (res.status !== 200 || !res.body || !Array.isArray(res.body.data)) {
      throw new Error(
        `Failed to load /onchain/networks?page=${page}: status=${res.status} error=${res.error ?? ""}`,
      );
    }

    for (const item of res.body.data) {
      const netId = item.id?.trim();
      const apId = item.attributes?.coingecko_asset_platform_id?.trim();
      const netName = item.attributes?.name?.trim() || netId || "";
      if (netId && apId && !map.has(apId)) {
        map.set(apId, { network: netId, networkName: netName });
      }
    }

    const hasNext = Boolean(res.body.links?.next);
    if (res.body.data.length === 0 || (!hasNext && page >= 3)) {
      break;
    }
  }

  if (!map.has("solana")) {
    map.set("solana", { network: "solana", networkName: "Solana" });
  }

  return map;
}

function parseTopPoolAndEarliest(body: OnchainTokenResponse | null): {
  topPool: ChainSide["topPool"];
  earliestPoolCreatedAt: Iso | null;
} {
  const included = (body?.included ?? []).filter(
    (p): p is OnchainPoolResource =>
      Boolean(p && p.type === "pool" && p.attributes?.address),
  );
  if (included.length === 0) {
    return { topPool: null, earliestPoolCreatedAt: null };
  }

  // Pick top pool according to GeckoTerminal's top_pools relationship order (never using reserve_in_usd).
  const firstRelId = body?.data?.relationships?.top_pools?.data?.[0]?.id;
  const chosen =
    (firstRelId ? included.find((p) => p.id === firstRelId) : undefined) ??
    included[0];

  const topPool: ChainSide["topPool"] = {
    address: chosen.attributes!.address!,
    name: chosen.attributes?.name ?? "",
    dexId: chosen.relationships?.dex?.data?.id ?? null,
  };

  let earliestIso: Iso | null = null;
  let earliestMs = Infinity;
  for (const pool of included) {
    const rawDate = pool.attributes?.pool_created_at;
    if (!rawDate) continue;
    const ms = Date.parse(rawDate);
    if (Number.isFinite(ms) && ms < earliestMs) {
      earliestMs = ms;
      earliestIso = rawDate;
    }
  }

  return { topPool, earliestPoolCreatedAt: earliestIso };
}

function parseDailyVolume(rawList: unknown[] | undefined): Point[] | null {
  if (!Array.isArray(rawList) || rawList.length === 0) return null;

  const parsed: Array<{ ms: number; iso: string; volume: number }> = [];
  for (const row of rawList) {
    if (!Array.isArray(row) || row.length < 6) continue;
    const unixSec = Number(row[0]);
    const vol = Number(row[5]);
    if (!Number.isFinite(unixSec) || !Number.isFinite(vol)) continue;
    const ms = unixSec * 1000;
    parsed.push({ ms, iso: new Date(ms).toISOString(), volume: vol });
  }

  if (parsed.length === 0) return null;

  parsed.sort((a, b) => a.ms - b.ms);

  const deduped: Point[] = [];
  let prevMs: number | null = null;
  for (const item of parsed) {
    if (prevMs !== null && item.ms === prevMs) {
      deduped[deduped.length - 1] = [item.iso, item.volume];
    } else {
      deduped.push([item.iso, item.volume]);
      prevMs = item.ms;
    }
  }

  return deduped.slice(-90);
}

interface InternalSideState {
  side: ChainSide;
  tokenStatus: number;
  earliestPoolCreatedAt: Iso | null;
  hasNoSolanaPools: boolean;
}

interface EvaluateOutcome {
  included: boolean;
  reason?: string;
  report?: TokenReport;
}

async function evaluateToken(
  coinId: string,
  ctx: PipelineContext,
  options: { enforceUniverseFilter: boolean },
): Promise<EvaluateOutcome> {
  if (ctx.networkMap.size === 0) {
    const loaded = await loadNetworkMap(ctx.cg);
    for (const [k, v] of loaded.entries()) {
      ctx.networkMap.set(k, v);
    }
  }

  const detailPath = `/coins/${encodeURIComponent(coinId)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`;
  let market = ctx.marketsById.get(coinId);

  const detailPromise = ctx.cg.get<CoinDetailResponse>(detailPath);
  const marketPromise = market
    ? Promise.resolve(null)
    : ctx.cg.get<MarketSnapshot[]>(
        `/coins/markets?vs_currency=usd&ids=${encodeURIComponent(coinId)}&per_page=1`,
      );

  const [detailRes, marketRes] = await Promise.all([
    detailPromise,
    marketPromise,
  ]);

  if (marketRes?.status === 200 && Array.isArray(marketRes.body) && marketRes.body[0]) {
    market = marketRes.body[0];
    ctx.marketsById.set(coinId, market);
  }

  if (detailRes.status !== 200 || !detailRes.body) {
    const reason = `CoinGecko /coins/${coinId} request failed (HTTP ${detailRes.status})`;
    if (options.enforceUniverseFilter) {
      return { included: false, reason };
    }
    throw new Error(reason);
  }

  const detail = detailRes.body;
  const symbol = (market?.symbol ?? detail.symbol ?? coinId).trim();
  const name = (market?.name ?? detail.name ?? coinId).trim();
  const image =
    market?.image ??
    detail.image?.large ??
    detail.image?.small ??
    detail.image?.thumb ??
    null;
  const marketCapUsd = parseNum(market?.market_cap);
  const marketCapRank =
    typeof market?.market_cap_rank === "number" &&
    Number.isFinite(market.market_cap_rank)
      ? market.market_cap_rank
      : null;
  const priceUsd = parseNum(market?.current_price);
  const categories = (detail.categories ?? []).filter(
    (c): c is string => typeof c === "string" && c.trim().length > 0,
  );
  const rawPrimary = detail.asset_platform_id?.trim() ?? "";
  const primaryPlatform = rawPrimary.length > 0 ? rawPrimary : null;
  const detailPlatforms = detail.detail_platforms ?? {};

  const solanaPlatformInfo = detailPlatforms.solana;
  const solanaAddress = solanaPlatformInfo?.contract_address?.trim() ?? "";
  if (!isUsableContractAddress(solanaAddress)) {
    const reason = "No valid Solana contract address in detail_platforms";
    if (options.enforceUniverseFilter) {
      return { included: false, reason };
    }
    throw new Error(`${coinId}: ${reason}`);
  }

  interface PlatformEntry {
    assetPlatform: string;
    network: string;
    networkName: string;
    address: string;
    isSolana: boolean;
    geckoterminalUrl: string;
  }

  const seenNetworks = new Set<string>();
  const platformEntries: PlatformEntry[] = [];

  const solNetInfo = ctx.networkMap.get("solana") ?? {
    network: "solana",
    networkName: "Solana",
  };
  seenNetworks.add(solNetInfo.network);
  platformEntries.push({
    assetPlatform: "solana",
    network: solNetInfo.network,
    networkName: solNetInfo.networkName,
    address: solanaAddress,
    isSolana: true,
    geckoterminalUrl:
      solanaPlatformInfo?.geckoterminal_url?.trim() ||
      `https://www.geckoterminal.com/${encodeURIComponent(solNetInfo.network)}/tokens/${encodeURIComponent(solanaAddress)}`,
  });

  for (const [assetPlatform, info] of Object.entries(detailPlatforms)) {
    if (assetPlatform === "solana") continue;
    const address = info?.contract_address?.trim() ?? "";
    if (!isUsableContractAddress(address)) continue;
    const netInfo = ctx.networkMap.get(assetPlatform);
    if (!netInfo) continue;
    if (seenNetworks.has(netInfo.network)) continue;
    seenNetworks.add(netInfo.network);
    platformEntries.push({
      assetPlatform,
      network: netInfo.network,
      networkName: netInfo.networkName,
      address,
      isSolana: false,
      geckoterminalUrl:
        info?.geckoterminal_url?.trim() ||
        `https://www.geckoterminal.com/${encodeURIComponent(netInfo.network)}/tokens/${encodeURIComponent(address)}`,
    });
  }

  if (options.enforceUniverseFilter && platformEntries.length < 2) {
    return {
      included: false,
      reason: "No other GeckoTerminal-mapped platform in detail_platforms",
    };
  }

  // Run Solana RPC mint verification in parallel with token-level GeckoTerminal queries
  const mintPromise = checkSolanaMint(
    ctx.rpc,
    solanaAddress,
    priceUsd,
    detailPlatforms,
  );

  const sidesPromise = Promise.all(
    platformEntries.map(async (entry): Promise<InternalSideState> => {
      const tokenPath = `/onchain/networks/${encodeURIComponent(entry.network)}/tokens/${encodeURIComponent(entry.address)}?include=top_pools`;
      const res = await ctx.cg.get<OnchainTokenResponse>(tokenPath);
      const sources: SourceRef[] = [
        {
          provider: "coingecko",
          path: `GET ${tokenPath}`,
          fetchedAt: res.fetchedAt,
        },
      ];
      const gaps: string[] = [];

      let liquidityUsd: number | null = null;
      let volume24hUsd: number | null = null;
      let topPool: ChainSide["topPool"] = null;
      let earliestPoolCreatedAt: Iso | null = null;
      let hasNoSolanaPools = false;

      if (res.status === 200 && res.body) {
        const attrs = res.body.data?.attributes;
        const parsedLiq = parseNum(attrs?.total_reserve_in_usd);
        const parsedVol = parseNum(attrs?.volume_usd?.h24);
        const poolInfo = parseTopPoolAndEarliest(res.body);
        topPool = poolInfo.topPool;
        earliestPoolCreatedAt = poolInfo.earliestPoolCreatedAt;

        if (entry.isSolana && (parsedLiq === null || parsedLiq === 0)) {
          liquidityUsd = 0;
          volume24hUsd = 0;
          hasNoSolanaPools = true;
          gaps.push("No Solana pools indexed by GeckoTerminal");
        } else {
          liquidityUsd = parsedLiq;
          volume24hUsd = parsedVol;
          if (liquidityUsd === null) {
            gaps.push("Token endpoint returned no total_reserve_in_usd");
          }
          if (volume24hUsd === null) {
            gaps.push("Token endpoint returned no 24h volume");
          }
        }
      } else if (res.status === 404) {
        if (entry.isSolana) {
          liquidityUsd = 0;
          volume24hUsd = 0;
          hasNoSolanaPools = true;
          gaps.push("No Solana pools indexed by GeckoTerminal");
        } else {
          gaps.push("Token not indexed by GeckoTerminal (404)");
        }
      } else {
        const statusLabel = res.status > 0 ? String(res.status) : "network";
        gaps.push(`request failed: ${statusLabel}`);
      }

      return {
        side: {
          network: entry.network,
          networkName: entry.networkName,
          assetPlatform: entry.assetPlatform,
          address: entry.address,
          isSolana: entry.isSolana,
          liquidityUsd,
          volume24hUsd,
          topPool,
          holders: null,
          dailyVolume: null,
          geckoterminalUrl: entry.geckoterminalUrl,
          gaps,
          sources,
        },
        tokenStatus: res.status,
        earliestPoolCreatedAt,
        hasNoSolanaPools,
      };
    }),
  );

  const [mintOutcome, sideStates] = await Promise.all([
    mintPromise,
    sidesPromise,
  ]);

  if (options.enforceUniverseFilter && !mintOutcome.validMint) {
    return {
      included: false,
      reason: mintOutcome.invalidReason ?? "Invalid Solana mint",
    };
  }

  const solanaState = sideStates.find((s) => s.side.isSolana)!;
  solanaState.side.sources.push(...mintOutcome.sources);

  const otherStates = sideStates
    .filter((s) => !s.side.isSolana)
    .sort((a, b) => {
      const aLiq = a.side.liquidityUsd;
      const bLiq = b.side.liquidityUsd;
      if (aLiq === null && bLiq === null) {
        return a.side.network.localeCompare(b.side.network);
      }
      if (aLiq === null) return 1;
      if (bLiq === null) return -1;
      if (bLiq !== aLiq) return bLiq - aLiq;
      const aVol = a.side.volume24hUsd ?? -1;
      const bVol = b.side.volume24hUsd ?? -1;
      if (bVol !== aVol) return bVol - aVol;
      return a.side.network.localeCompare(b.side.network);
    });

  const earliestPoolByNetwork: Record<string, Iso | null> = {};
  const networkToPlatform: Record<string, string> = {};
  for (const s of [solanaState, ...otherStates]) {
    earliestPoolByNetwork[s.side.network] = s.earliestPoolCreatedAt;
    networkToPlatform[s.side.network] = s.side.assetPlatform;
  }

  const origin = resolveOrigin({
    mint: mintOutcome.mintCheck,
    primaryPlatform,
    earliestPoolByNetwork,
    networkToPlatform,
  });

  if (options.enforceUniverseFilter) {
    const minHome = ctx.thresholds.minHomeLiquidityUsd;
    const minHomeStr = `$${minHome.toLocaleString("en-US")}`;
    if (origin.platform === "solana") {
      const solLiq = solanaState.side.liquidityUsd;
      if (solLiq === null || solLiq < minHome) {
        const liqStr =
          solLiq === null ? "unknown" : `$${Math.round(solLiq).toLocaleString("en-US")}`;
        return {
          included: false,
          reason: `Solana-origin token: Solana side liquidityUsd ${liqStr} is below ${minHomeStr}`,
        };
      }
    } else {
      const maxOtherLiq = otherStates.reduce<number | null>((max, s) => {
        if (s.side.liquidityUsd === null) return max;
        return max === null ? s.side.liquidityUsd : Math.max(max, s.side.liquidityUsd);
      }, null);

      if (maxOtherLiq === null || maxOtherLiq < minHome) {
        const maxStr =
          maxOtherLiq === null ? "none" : `$${Math.round(maxOtherLiq).toLocaleString("en-US")}`;
        return {
          included: false,
          reason: `No non-Solana side has liquidityUsd >= ${minHomeStr} (max: ${maxStr})`,
        };
      }
    }
  }

  // Select up to MAX_SERIES_SIDES (8) sides for holders + daily volume:
  // Solana + highest-liquidity other sides with liquidityUsd >= minSideLiquidityUsd.
  const qualifiedOtherStates = otherStates.filter(
    (s) =>
      s.tokenStatus === 200 &&
      s.side.liquidityUsd !== null &&
      s.side.liquidityUsd >= ctx.thresholds.minSideLiquidityUsd,
  );
  const chosenOthers = qualifiedOtherStates.slice(0, MAX_SERIES_SIDES - 1);
  const chosenOtherSet = new Set(chosenOthers);

  for (const s of otherStates) {
    if (chosenOtherSet.has(s)) continue;
    if (s.tokenStatus === 200) {
      if (
        s.side.liquidityUsd === null ||
        s.side.liquidityUsd < ctx.thresholds.minSideLiquidityUsd
      ) {
        s.side.gaps.push(
          `Holders and daily volume not fetched (liquidity below $${ctx.thresholds.minSideLiquidityUsd.toLocaleString("en-US")} threshold)`,
        );
      } else {
        s.side.gaps.push(
          `Holders and daily volume not fetched (outside top ${MAX_SERIES_SIDES} sides)`,
        );
      }
    }
  }

  const sidesToFetchSeries: InternalSideState[] = [];
  if (solanaState.tokenStatus === 200) {
    sidesToFetchSeries.push(solanaState);
  } else {
    solanaState.side.gaps.push(
      `Holders and daily volume not fetched (token endpoint returned ${solanaState.tokenStatus || "error"})`,
    );
  }
  sidesToFetchSeries.push(...chosenOthers);

  await Promise.all(
    sidesToFetchSeries.map(async (state) => {
      const netEnc = encodeURIComponent(state.side.network);
      const addrEnc = encodeURIComponent(state.side.address);
      const holdersPath = `/onchain/networks/${netEnc}/tokens/${addrEnc}/holders_chart?days=max`;
      const ohlcvPath = `/onchain/networks/${netEnc}/tokens/${addrEnc}/ohlcv/day?limit=90`;

      const [holdersRes, ohlcvRes] = await Promise.all([
        ctx.cg.get<HoldersChartResponse>(holdersPath),
        ctx.cg.get<OhlcvResponse>(ohlcvPath),
      ]);

      state.side.sources.push(
        {
          provider: "coingecko",
          path: `GET ${holdersPath}`,
          fetchedAt: holdersRes.fetchedAt,
        },
        {
          provider: "coingecko",
          path: `GET ${ohlcvPath}`,
          fetchedAt: ohlcvRes.fetchedAt,
        },
      );

      if (holdersRes.status === 200) {
        const stats = buildHolderStats(
          holdersRes.body?.data?.attributes?.token_holders_list,
        );
        if (stats) {
          state.side.holders = stats;
        } else {
          state.side.gaps.push("holders_chart returned no points");
        }
      } else if (holdersRes.status === 404) {
        state.side.gaps.push("holders_chart unavailable (404)");
      } else {
        const st = holdersRes.status > 0 ? String(holdersRes.status) : "network";
        state.side.gaps.push(`holders_chart request failed: ${st}`);
      }

      if (ohlcvRes.status === 200) {
        const daily = parseDailyVolume(
          ohlcvRes.body?.data?.attributes?.ohlcv_list,
        );
        if (daily) {
          state.side.dailyVolume = daily;
        } else {
          state.side.gaps.push("ohlcv/day returned no candles");
        }
      } else if (ohlcvRes.status === 404) {
        state.side.gaps.push("ohlcv/day unavailable (404)");
      } else {
        const st = ohlcvRes.status > 0 ? String(ohlcvRes.status) : "network";
        state.side.gaps.push(`ohlcv/day request failed: ${st}`);
      }
    }),
  );

  const group = classifyGroup(categories);

  const others = otherStates.map((s) => s.side);
  const metrics = computeMetrics({
    solana: solanaState.side,
    others,
    mint: mintOutcome.mintCheck,
  });

  const { regime, regimeReasons, flags } = classifyRegime({
    symbol,
    origin,
    solana: solanaState.side,
    metrics,
    hasNoSolanaPools: solanaState.hasNoSolanaPools,
    thresholds: ctx.thresholds,
  });

  const generatedAt = new Date().toISOString();
  const baseReport: Omit<TokenReport, "reportHash"> = {
    id: coinId,
    symbol,
    name,
    image,
    marketCapUsd,
    marketCapRank,
    priceUsd,
    categories,
    group,
    primaryPlatform,
    origin,
    solana: solanaState.side,
    others,
    mint: mintOutcome.mintCheck,
    metrics,
    regime,
    regimeReasons,
    flags,
    generatedAt,
  };

  const reportHash = hashReport(baseReport);
  const report: TokenReport = { ...baseReport, reportHash };

  return { included: true, report };
}

export async function buildTokenReport(
  coinId: string,
  ctx: PipelineContext,
): Promise<TokenReport> {
  const outcome = await evaluateToken(coinId, ctx, {
    enforceUniverseFilter: false,
  });
  if (!outcome.report) {
    throw new Error(outcome.reason ?? `Failed to build report for ${coinId}`);
  }
  return outcome.report;
}

function summarizeHolders(
  holders: HolderStats | null,
): Omit<HolderStats, "series"> | null {
  if (!holders) return null;
  const { series: _series, ...rest } = holders;
  void _series;
  return rest;
}

function summarizeSide(
  side: ChainSide,
): Omit<ChainSide, "holders" | "dailyVolume"> & {
  holders: Omit<HolderStats, "series"> | null;
} {
  const { holders, dailyVolume: _dailyVolume, ...rest } = side;
  void _dailyVolume;
  return {
    ...rest,
    holders: summarizeHolders(holders),
  };
}

export function toTokenSummary(report: TokenReport): TokenSummary {
  const { solana, others, ...rest } = report;
  return {
    ...rest,
    solana: summarizeSide(solana),
    topOther: others[0] ? summarizeSide(others[0]) : null,
    otherChainCount: others.length,
  };
}

function countCalls(logs: readonly RequestLogEntry[]): SnapshotIndex["calls"] {
  let coingecko = 0;
  let rpc = 0;
  let failed = 0;

  for (const entry of logs) {
    if (entry.provider === "coingecko") coingecko++;
    else rpc++;

    const isError =
      entry.status === 0 ||
      (entry.status >= 400 && entry.status !== 404) ||
      (entry.status >= 200 && entry.status < 300 && Boolean(entry.error));
    if (isError) failed++;
  }

  return { coingecko, rpc, failed };
}

async function pathExists(p: string): Promise<boolean> {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

export interface SnapshotRunResult {
  index: SnapshotIndex;
  reports: TokenReport[];
  outputDir: string;
}

export async function runSnapshotPipeline(options: {
  outputDir?: string;
  thresholds?: Thresholds;
  onProgress?: (msg: string) => void;
} = {}): Promise<SnapshotRunResult> {
  const thresholds = options.thresholds ?? DEFAULT_THRESHOLDS;
  const outputDir = resolve(options.outputDir ?? "data/snapshot");
  const log = options.onProgress ?? (() => {});

  const ctx = createPipelineContext({ thresholds });

  log("Loading onchain networks...");
  const networkMap = await loadNetworkMap(ctx.cg);
  for (const [k, v] of networkMap.entries()) {
    ctx.networkMap.set(k, v);
  }
  log(`Mapped ${ctx.networkMap.size} asset platforms to onchain networks.`);

  log("Fetching /coins/list?include_platform=true...");
  const listRes = await ctx.cg.get<CoinListItem[]>(
    "/coins/list?include_platform=true",
  );
  if (listRes.status !== 200 || !Array.isArray(listRes.body)) {
    throw new Error(
      `Failed to fetch /coins/list: status=${listRes.status} error=${listRes.error ?? ""}`,
    );
  }

  const multichainCandidates: CoinListItem[] = [];
  for (const coin of listRes.body) {
    const platforms = coin.platforms ?? {};
    const solAddr = platforms.solana?.trim() ?? "";
    if (!isUsableContractAddress(solAddr)) continue;

    let hasOtherMapped = false;
    for (const [platform, addr] of Object.entries(platforms)) {
      if (platform === "solana") continue;
      if (!isUsableContractAddress(addr)) continue;
      if (ctx.networkMap.has(platform)) {
        hasOtherMapped = true;
        break;
      }
    }
    if (hasOtherMapped) {
      multichainCandidates.push(coin);
    }
  }
  log(
    `Found ${multichainCandidates.length} multi-chain Solana candidates in /coins/list.`,
  );

  const idBatches = batchIds(
    multichainCandidates.map((c) => c.id),
    100,
    1800,
  );
  log(`Fetching /coins/markets across ${idBatches.length} batches...`);

  const marketItems: MarketSnapshot[] = [];
  await mapLimit(idBatches, 4, async (batch) => {
    const idsParam = batch.map((id) => encodeURIComponent(id)).join(",");
    const res = await ctx.cg.get<MarketSnapshot[]>(
      `/coins/markets?vs_currency=usd&ids=${idsParam}&per_page=250`,
    );
    if (res.status !== 200 || !Array.isArray(res.body)) {
      throw new Error(
        `Failed to fetch /coins/markets batch: status=${res.status} error=${res.error ?? ""}`,
      );
    }
    for (const item of res.body) {
      ctx.marketsById.set(item.id, item);
      if (item.market_cap !== null && Number.isFinite(item.market_cap)) {
        marketItems.push(item);
      }
    }
  });

  // Deduplicate by coin id (in case of any API overlap) and rank by market_cap desc
  const uniqueRanked = Array.from(
    new Map(marketItems.map((m) => [m.id, m])).values(),
  ).sort((a, b) => {
    const mcDiff = (b.market_cap ?? 0) - (a.market_cap ?? 0);
    if (mcDiff !== 0) return mcDiff;
    const rankA = a.market_cap_rank ?? Number.MAX_SAFE_INTEGER;
    const rankB = b.market_cap_rank ?? Number.MAX_SAFE_INTEGER;
    if (rankA !== rankB) return rankA - rankB;
    return a.id.localeCompare(b.id);
  });

  const topCandidates = uniqueRanked.slice(0, thresholds.universeTopN);
  log(
    `Ranked ${uniqueRanked.length} candidates with market cap; evaluating top ${topCandidates.length}...`,
  );

  let completed = 0;
  const evalResults = await mapLimit(
    topCandidates,
    COIN_CONCURRENCY,
    async (candidate) => {
      const outcome = await evaluateToken(candidate.id, ctx, {
        enforceUniverseFilter: true,
      });
      completed++;
      if (completed % 25 === 0 || completed === topCandidates.length) {
        log(`Evaluated ${completed}/${topCandidates.length} candidates...`);
      }
      return { candidate, outcome };
    },
  );

  const reports: TokenReport[] = [];
  const excluded: Array<{ id: string; symbol: string; reason: string }> = [];

  for (const { candidate, outcome } of evalResults) {
    if (outcome.included && outcome.report) {
      reports.push(outcome.report);
    } else {
      excluded.push({
        id: candidate.id,
        symbol: candidate.symbol,
        reason: outcome.reason ?? "Excluded",
      });
    }
  }

  // Sort included reports by marketCapRank asc (nulls last, tie-break marketCapUsd desc, id asc)
  reports.sort((a, b) => {
    const rankA = a.marketCapRank ?? Number.MAX_SAFE_INTEGER;
    const rankB = b.marketCapRank ?? Number.MAX_SAFE_INTEGER;
    if (rankA !== rankB) return rankA - rankB;
    const mcDiff = (b.marketCapUsd ?? -1) - (a.marketCapUsd ?? -1);
    if (mcDiff !== 0) return mcDiff;
    return a.id.localeCompare(b.id);
  });

  const generatedAt = new Date().toISOString();
  const headline = computeHeadline(reports);
  const counts = computeRegimeCounts(reports);
  const calls = countCalls(ctx.requestLogs);

  const index: SnapshotIndex = {
    schemaVersion: 1,
    generatedAt,
    thresholds,
    universe: {
      rule: UNIVERSE_RULE,
      candidates: topCandidates.length,
      included: reports.length,
      excluded,
    },
    headline,
    counts,
    calls,
    tokens: reports.map(toTokenSummary),
  };

  // Atomic write via temp directory and swap
  const parentDir = dirname(outputDir);
  const suffix = `${Date.now()}-${process.pid}`;
  const tmpDir = join(parentDir, `.snapshot-tmp-${suffix}`);
  const oldDir = join(parentDir, `.snapshot-old-${suffix}`);
  const tokensDir = join(tmpDir, "tokens");

  try {
    await mkdir(tokensDir, { recursive: true });

    await Promise.all(
      reports.map((report) =>
        writeFile(
          join(tokensDir, `${report.id}.json`),
          `${JSON.stringify(report, null, 2)}\n`,
          "utf8",
        ),
      ),
    );

    await writeFile(
      join(tmpDir, "index.json"),
      `${JSON.stringify(index, null, 2)}\n`,
      "utf8",
    );

    const reqLines =
      ctx.requestLogs.map((entry) => JSON.stringify(entry)).join("\n") +
      (ctx.requestLogs.length > 0 ? "\n" : "");
    await writeFile(join(tmpDir, "requests.jsonl"), reqLines, "utf8");

    const hadExisting = await pathExists(outputDir);
    if (hadExisting) {
      await rename(outputDir, oldDir);
    }

    try {
      await rename(tmpDir, outputDir);
    } catch (swapErr) {
      if (hadExisting && (await pathExists(oldDir))) {
        await rename(oldDir, outputDir);
      }
      throw swapErr;
    }

    if (hadExisting) {
      await rm(oldDir, { recursive: true, force: true });
    }
  } catch (err) {
    await rm(tmpDir, { recursive: true, force: true });
    throw err;
  }

  log(`Snapshot written atomically to ${outputDir}`);
  return { index, reports, outputDir };
}
