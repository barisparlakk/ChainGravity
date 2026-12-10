import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { ChainSide, Origin, TokenMetrics } from "../types";
import { classifyRegime } from "./regime";

function baseSolana(overrides: Partial<ChainSide> = {}): ChainSide {
  return {
    network: "solana",
    networkName: "Solana",
    assetPlatform: "solana",
    address: "So11111111111111111111111111111111111111112",
    isSolana: true,
    liquidityUsd: 100_000,
    volume24hUsd: 50_000,
    topPool: null,
    holders: null,
    dailyVolume: null,
    geckoterminalUrl: "https://www.geckoterminal.com/solana/tokens/x",
    gaps: [],
    sources: [],
    ...overrides,
  };
}

function baseMetrics(overrides: Partial<TokenMetrics> = {}): TokenMetrics {
  return {
    solLiquidityShare: 0.1,
    solVolumeShare24h: 0.1,
    solHolderShare: null,
    solHolderShare90dAgo: null,
    solHolderGrowth90d: 0.05,
    topOtherHolderGrowth90d: null,
    solVolumeShare30d: null,
    solVolumeSharePrev30d: null,
    solSupplyValueUsd: null,
    bridgedValueUsd: null,
    idleMultiple: null,
    chainsCompared: 2,
    holderShareChains: [],
    ...overrides,
  };
}

function baseOrigin(overrides: Partial<Origin> = {}): Origin {
  return {
    platform: "ethereum",
    evidence: "coingecko-primary-platform",
    detail: "Coingecko primary platform: ethereum",
    earliestPoolByNetwork: {},
    disputed: false,
    ...overrides,
  };
}

describe("classifyRegime", () => {
  it("classifies solana-native when origin.platform === 'solana'", () => {
    const res = classifyRegime({
      symbol: "BONK",
      origin: baseOrigin({ platform: "solana", detail: "Coingecko primary platform: solana" }),
      solana: baseSolana(),
      metrics: baseMetrics({ solLiquidityShare: 0.001, solVolumeShare24h: 0.001 }),
      hasNoSolanaPools: false,
    });
    assert.equal(res.regime, "solana-native");
  });

  it("classifies insufficient-data when Solana liquidity is null", () => {
    const res = classifyRegime({
      symbol: "FOO",
      origin: baseOrigin(),
      solana: baseSolana({ liquidityUsd: null }),
      metrics: baseMetrics({ solLiquidityShare: null }),
      hasNoSolanaPools: false,
    });
    assert.equal(res.regime, "insufficient-data");
  });

  it("classifies ghost-bridge strictly below 0.02; exactly 0.02 is NOT ghost", () => {
    const ghost = classifyRegime({
      symbol: "LINK",
      origin: baseOrigin(),
      solana: baseSolana(),
      metrics: baseMetrics({ solLiquidityShare: 0.004, solVolumeShare24h: 0.008 }),
      hasNoSolanaPools: false,
    });
    assert.equal(ghost.regime, "ghost-bridge");
    assert.ok(ghost.regimeReasons.some((r) => r.includes("0.4%")));

    const ghostNullVol = classifyRegime({
      symbol: "DEAD",
      origin: baseOrigin(),
      solana: baseSolana({ liquidityUsd: 0, volume24hUsd: 0 }),
      metrics: baseMetrics({ solLiquidityShare: 0, solVolumeShare24h: null }),
      hasNoSolanaPools: true,
    });
    assert.equal(ghostNullVol.regime, "ghost-bridge");
    assert.ok(ghostNullVol.flags.includes("no-solana-pools"));

    // Boundary: exactly 0.02 liquidity share -> NOT ghost (outpost)
    const atBoundaryLiq = classifyRegime({
      symbol: "EDGE1",
      origin: baseOrigin(),
      solana: baseSolana(),
      metrics: baseMetrics({ solLiquidityShare: 0.02, solVolumeShare24h: 0.01 }),
      hasNoSolanaPools: false,
    });
    assert.equal(atBoundaryLiq.regime, "outpost");

    // Boundary: liquidity < 0.02 but volume === 0.02 -> NOT ghost (outpost)
    const atBoundaryVol = classifyRegime({
      symbol: "EDGE2",
      origin: baseOrigin(),
      solana: baseSolana(),
      metrics: baseMetrics({ solLiquidityShare: 0.01, solVolumeShare24h: 0.02 }),
      hasNoSolanaPools: false,
    });
    assert.equal(atBoundaryVol.regime, "outpost");
  });

  it("classifies moved-in at >= 0.25 unless fading (< -0.10)", () => {
    // Exactly 0.25 -> moved-in
    const movedInLiq = classifyRegime({
      symbol: "MIG",
      origin: baseOrigin(),
      solana: baseSolana(),
      metrics: baseMetrics({ solLiquidityShare: 0.25, solVolumeShare24h: 0.1, solHolderGrowth90d: -0.1 }),
      hasNoSolanaPools: false,
    });
    assert.equal(movedInLiq.regime, "moved-in");
    assert.ok(!movedInLiq.flags.includes("fading"));

    // Volume >= 0.25 -> moved-in
    const movedInVol = classifyRegime({
      symbol: "MIGV",
      origin: baseOrigin(),
      solana: baseSolana(),
      metrics: baseMetrics({ solLiquidityShare: 0.1, solVolumeShare24h: 0.25, solHolderGrowth90d: null }),
      hasNoSolanaPools: false,
    });
    assert.equal(movedInVol.regime, "moved-in");

    // Fading (< -0.10) blocks moved-in -> outpost + fading flag
    const fadingOutpost = classifyRegime({
      symbol: "FADE",
      origin: baseOrigin({ disputed: true }),
      solana: baseSolana(),
      metrics: baseMetrics({ solLiquidityShare: 0.4, solVolumeShare24h: 0.4, solHolderGrowth90d: -0.11 }),
      hasNoSolanaPools: false,
    });
    assert.equal(fadingOutpost.regime, "outpost");
    assert.ok(fadingOutpost.flags.includes("fading"));
    assert.ok(fadingOutpost.flags.includes("origin-disputed"));
  });

  it("adds origin-unknown flag when origin evidence is unknown", () => {
    const res = classifyRegime({
      symbol: "UNK",
      origin: baseOrigin({ platform: null, evidence: "unknown" }),
      solana: baseSolana(),
      metrics: baseMetrics({ solLiquidityShare: 0.1, solVolumeShare24h: 0.1 }),
      hasNoSolanaPools: false,
    });
    assert.equal(res.regime, "outpost");
    assert.ok(res.flags.includes("origin-unknown"));
  });
});
