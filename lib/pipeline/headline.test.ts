import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { TokenReport } from "../types";
import { computeHeadline, computeRegimeCounts } from "./headline";

function makeReport(overrides: Partial<TokenReport>): TokenReport {
  return {
    id: "tok",
    symbol: "TOK",
    name: "Token",
    image: null,
    marketCapUsd: 1_000_000,
    marketCapRank: 100,
    priceUsd: 1,
    categories: [],
    group: "crypto",
    primaryPlatform: "ethereum",
    origin: {
      platform: "ethereum",
      evidence: "coingecko-primary-platform",
      detail: "Coingecko primary platform: ethereum",
      earliestPoolByNetwork: {},
      disputed: false,
    },
    solana: {
      network: "solana",
      networkName: "Solana",
      assetPlatform: "solana",
      address: "Mint",
      isSolana: true,
      liquidityUsd: 10_000,
      volume24hUsd: 1_000,
      topPool: null,
      holders: null,
      dailyVolume: null,
      geckoterminalUrl: "https://www.geckoterminal.com/solana/tokens/Mint",
      gaps: [],
      sources: [],
    },
    others: [],
    mint: null,
    metrics: {
      solLiquidityShare: 0.005,
      solVolumeShare24h: 0.004,
      solHolderShare: null,
      solHolderShare90dAgo: null,
      solHolderGrowth90d: null,
      topOtherHolderGrowth90d: null,
      solVolumeShare30d: null,
      solVolumeSharePrev30d: null,
      solSupplyValueUsd: null,
      bridgedValueUsd: null,
      idleMultiple: null,
      chainsCompared: 2,
      holderShareChains: [],
    },
    regime: "ghost-bridge",
    regimeReasons: [],
    flags: [],
    generatedAt: "2026-12-10T00:00:00.000Z",
    reportHash: "abc",
    ...overrides,
  };
}

describe("computeHeadline and computeRegimeCounts", () => {
  it("computes scoped crypto headline numbers, cutoffs (1%/2%/5%), median, and wormhole totals", () => {
    const wormholeGhost = makeReport({
      id: "sushi",
      regime: "ghost-bridge",
      solana: { ...makeReport({}).solana, liquidityUsd: 2_000 },
      mint: {
        mint: "m1",
        program: "spl-token",
        supplyRaw: "100",
        decimals: 0,
        supply: 100,
        mintAuthority: "BCD75RNBHrJJpW4dXVagL5mPjzRLnVZq4YirJdjEYMV7",
        freezeAuthority: null,
        bridge: {
          kind: "wormhole-portal",
          originChainId: 2,
          originChainName: "Ethereum",
          originAddress: "0x6b35",
          matchesCoingecko: true,
        },
        supplyValueUsd: 500_000,
        slot: 1,
        checkedAt: "2026-12-10T00:00:00.000Z",
        error: null,
      },
      metrics: {
        ...makeReport({}).metrics,
        solLiquidityShare: 0.005, // 0.5% -> ghost at 1%, 2%, 5%
        solVolumeShare24h: 0.003,
        bridgedValueUsd: 500_000,
      },
    });

    const ghostAt2 = makeReport({
      id: "tok2",
      regime: "ghost-bridge",
      metrics: {
        ...makeReport({}).metrics,
        solLiquidityShare: 0.015, // 1.5% -> ghost at 2%, 5%, NOT 1%
        solVolumeShare24h: 0.01,
      },
    });

    const outpostAt3 = makeReport({
      id: "tok3",
      regime: "outpost",
      metrics: {
        ...makeReport({}).metrics,
        solLiquidityShare: 0.03, // 3.0% -> ghost at 5% only
        solVolumeShare24h: 0.04,
      },
    });

    const movedIn = makeReport({
      id: "tok4",
      regime: "moved-in",
      metrics: {
        ...makeReport({}).metrics,
        solLiquidityShare: 0.4, // 40.0%
        solVolumeShare24h: 0.5,
      },
    });

    // Excluded from headline scope:
    const stable = makeReport({ id: "usdc", group: "stablecoin", regime: "outpost" });
    const native = makeReport({ id: "bonk", group: "crypto", regime: "solana-native" });
    const insuf = makeReport({ id: "bad", group: "crypto", regime: "insufficient-data" });

    const all = [wormholeGhost, ghostAt2, outpostAt3, movedIn, stable, native, insuf];
    const headline = computeHeadline(all);
    const counts = computeRegimeCounts(all);

    assert.deepEqual(counts, {
      "moved-in": 1,
      outpost: 2,
      "ghost-bridge": 2,
      "solana-native": 1,
      "insufficient-data": 1,
    });

    assert.equal(headline.numbers.studied, 4);
    assert.equal(headline.numbers.ghostAt1pct, 1);
    assert.equal(headline.numbers.ghostAt2pct, 2);
    assert.equal(headline.numbers.ghostAt5pct, 3);
    assert.equal(headline.numbers.movedIn, 1);
    assert.equal(headline.numbers.outposts, 1);
    // Shares in pct: [0.5, 1.5, 3.0, 40.0] -> median = (1.5 + 3.0) / 2 = 2.25 -> rounded 1 dec = 2.3
    assert.equal(headline.numbers.medianSolLiquiditySharePct, 2.3);
    assert.equal(headline.numbers.verifiedWormholeGhosts, 1);
    assert.equal(headline.numbers.verifiedWormholeGhostBridgedUsd, 500_000);
    assert.equal(headline.numbers.verifiedWormholeGhostSolLiquidityUsd, 2_000);
    assert.equal(
      headline.text,
      "Of 4 tokens that expanded to Solana from another chain, 2 are ghost bridges: Solana holds under 2% of their DEX liquidity and trading. The median token keeps 2.3% of its liquidity on Solana.",
    );
  });
});
