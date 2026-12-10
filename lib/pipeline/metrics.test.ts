import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { ChainSide, HolderStats, Point, SolanaMintCheck } from "../types";
import { computeMetrics } from "./metrics";

function makeSide(overrides: Partial<ChainSide>): ChainSide {
  return {
    network: "eth",
    networkName: "Ethereum",
    assetPlatform: "ethereum",
    address: "0xabc",
    isSolana: false,
    liquidityUsd: 100_000,
    volume24hUsd: 50_000,
    topPool: null,
    holders: null,
    dailyVolume: null,
    geckoterminalUrl: "https://www.geckoterminal.com/eth/tokens/0xabc",
    gaps: [],
    sources: [],
    ...overrides,
  };
}

function makeHolders(latest: number, d90: number | null): HolderStats {
  return {
    latest,
    latestAt: "2026-12-10T00:00:00.000Z",
    d30: latest,
    d90,
    firstAt: "2026-01-01T00:00:00.000Z",
    series: [],
  };
}

function makeDailyPoints(startDay: number, count: number, volumePerDay: number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < count; i++) {
    out.push([new Date((startDay + i) * 86_400_000).toISOString(), volumePerDay]);
  }
  return out;
}

function makeMint(overrides: Partial<SolanaMintCheck> = {}): SolanaMintCheck {
  return {
    mint: "So11111111111111111111111111111111111111112",
    program: "spl-token",
    supplyRaw: "1000000000",
    decimals: 6,
    supply: 1000,
    mintAuthority: null,
    freezeAuthority: null,
    bridge: { kind: "fixed-supply" },
    supplyValueUsd: 500_000,
    slot: 123,
    checkedAt: "2026-12-10T00:00:00.000Z",
    error: null,
    ...overrides,
  };
}

describe("computeMetrics", () => {
  it("computes liquidity/volume shares and handles nulls and zero Solana liquidity", () => {
    const solana = makeSide({
      network: "solana",
      networkName: "Solana",
      assetPlatform: "solana",
      isSolana: true,
      liquidityUsd: 0,
      volume24hUsd: 0,
    });
    const eth = makeSide({ network: "eth", liquidityUsd: 1_000_000, volume24hUsd: 500_000 });
    const bsc = makeSide({ network: "bsc", liquidityUsd: null, volume24hUsd: null });

    const metrics = computeMetrics({
      solana,
      others: [eth, bsc],
      mint: makeMint({ supplyValueUsd: 200_000 }),
    });

    assert.equal(metrics.solLiquidityShare, 0);
    assert.equal(metrics.solVolumeShare24h, 0);
    assert.equal(metrics.chainsCompared, 2);
    assert.equal(metrics.idleMultiple, null); // liquidity is 0
    assert.equal(metrics.solSupplyValueUsd, 200_000);
    assert.equal(metrics.bridgedValueUsd, null); // fixed-supply, not wormhole
  });

  it("returns null liquidity/volume shares when Solana side failed (null)", () => {
    const solana = makeSide({
      network: "solana",
      isSolana: true,
      liquidityUsd: null,
      volume24hUsd: null,
    });
    const eth = makeSide({ network: "eth", liquidityUsd: 1_000_000, volume24hUsd: 500_000 });

    const metrics = computeMetrics({ solana, others: [eth], mint: null });
    assert.equal(metrics.solLiquidityShare, null);
    assert.equal(metrics.solVolumeShare24h, null);
    assert.equal(metrics.chainsCompared, 1);
  });

  it("enforces same-set rule for holderShareChains and excludes chains missing d90", () => {
    const solana = makeSide({
      network: "solana",
      isSolana: true,
      liquidityUsd: 50_000,
      holders: makeHolders(200, 100), // +100%
    });
    const eth = makeSide({
      network: "eth",
      liquidityUsd: 500_000,
      holders: makeHolders(800, 900), // -11.11%
    });
    // Base has latest but NO d90 -> must be excluded from BOTH now and 90d shares
    const base = makeSide({
      network: "base",
      liquidityUsd: 100_000,
      holders: makeHolders(5000, null),
    });

    const metrics = computeMetrics({
      solana,
      others: [eth, base],
      mint: makeMint({
        bridge: {
          kind: "wormhole-portal",
          originChainId: 2,
          originChainName: "Ethereum",
          originAddress: "0x123",
          matchesCoingecko: true,
        },
        supplyValueUsd: 500_000,
      }),
    });

    assert.deepEqual(metrics.holderShareChains, ["solana", "eth"]);
    assert.ok(Math.abs((metrics.solHolderShare ?? 0) - 0.2) < 1e-9); // 200 / (200+800)
    assert.ok(Math.abs((metrics.solHolderShare90dAgo ?? 0) - 0.1) < 1e-9); // 100 / (100+900)
    assert.ok(Math.abs((metrics.solHolderGrowth90d ?? 0) - 1.0) < 1e-9);
    assert.ok(Math.abs((metrics.topOtherHolderGrowth90d ?? 0) - (800 / 900 - 1)) < 1e-9);
    assert.equal(metrics.bridgedValueUsd, 500_000);
    assert.equal(metrics.idleMultiple, 10); // 500k / 50k
  });

  it("returns null holder shares if Solana is missing d90", () => {
    const solana = makeSide({
      network: "solana",
      isSolana: true,
      holders: makeHolders(200, null),
    });
    const eth = makeSide({
      network: "eth",
      holders: makeHolders(800, 700),
    });

    const metrics = computeMetrics({ solana, others: [eth], mint: null });
    assert.deepEqual(metrics.holderShareChains, []);
    assert.equal(metrics.solHolderShare, null);
    assert.equal(metrics.solHolderShare90dAgo, null);
  });

  it("computes aligned 30d and previous 30d volume shares across chains", () => {
    // Days 20001..20060 (60 days):
    // prev 30d = 20001..20030, last 30d = 20031..20060
    const solPrev = makeDailyPoints(20001, 30, 100); // 3,000
    const solCur = makeDailyPoints(20031, 30, 300); // 9,000
    const ethPrev = makeDailyPoints(20001, 30, 900); // 27,000
    const ethCur = makeDailyPoints(20031, 30, 700); // 21,000

    const solana = makeSide({
      network: "solana",
      isSolana: true,
      dailyVolume: [...solPrev, ...solCur],
    });
    const eth = makeSide({
      network: "eth",
      dailyVolume: [...ethPrev, ...ethCur],
    });

    const metrics = computeMetrics({ solana, others: [eth], mint: null });
    assert.ok(Math.abs((metrics.solVolumeShare30d ?? 0) - 0.3) < 1e-9); // 9k / 30k
    assert.ok(Math.abs((metrics.solVolumeSharePrev30d ?? 0) - 0.1) < 1e-9); // 3k / 30k
  });

  it("returns null 30d volume shares if Solana has no dailyVolume", () => {
    const solana = makeSide({ network: "solana", isSolana: true, dailyVolume: null });
    const eth = makeSide({
      network: "eth",
      dailyVolume: makeDailyPoints(20001, 60, 500),
    });

    const metrics = computeMetrics({ solana, others: [eth], mint: null });
    assert.equal(metrics.solVolumeShare30d, null);
    assert.equal(metrics.solVolumeSharePrev30d, null);
  });
});
