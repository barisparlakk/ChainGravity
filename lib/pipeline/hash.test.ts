import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { TokenReport } from "../types";
import { canonicalJson, hashReport } from "./hash";

describe("canonicalJson and hashReport", () => {
  it("produces identical canonical JSON regardless of object key order", () => {
    const a = { z: 1, a: { d: 4, b: [3, { y: true, x: null }] } };
    const b = { a: { b: [3, { x: null, y: true }], d: 4 }, z: 1 };
    assert.equal(canonicalJson(a), canonicalJson(b));
  });

  it("produces identical sha256 hash regardless of key order or existing reportHash", () => {
    const report1 = {
      id: "chainlink",
      symbol: "link",
      name: "Chainlink",
      image: null,
      marketCapUsd: 100,
      marketCapRank: 15,
      priceUsd: 10,
      categories: ["Oracle"],
      group: "crypto",
      primaryPlatform: "ethereum",
      origin: {
        platform: "ethereum",
        evidence: "coingecko-primary-platform",
        detail: "Coingecko primary platform: ethereum",
        earliestPoolByNetwork: { solana: null, eth: "2020-01-01T00:00:00Z" },
        disputed: false,
      },
      solana: {
        network: "solana",
        networkName: "Solana",
        assetPlatform: "solana",
        address: "Mint",
        isSolana: true,
        liquidityUsd: 1000,
        volume24hUsd: 500,
        topPool: null,
        holders: null,
        dailyVolume: null,
        geckoterminalUrl: "https://example.com",
        gaps: [],
        sources: [],
      },
      others: [],
      mint: null,
      metrics: {
        solLiquidityShare: 0.004,
        solVolumeShare24h: 0.005,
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
      regimeReasons: ["reason"],
      flags: [],
      generatedAt: "2026-12-10T00:00:00.000Z",
      reportHash: "old-hash",
    } as TokenReport;

    // Same object constructed with reversed top-level and nested keys
    const report2 = {
      reportHash: "different-hash",
      generatedAt: report1.generatedAt,
      flags: report1.flags,
      regimeReasons: report1.regimeReasons,
      regime: report1.regime,
      metrics: Object.fromEntries(Object.entries(report1.metrics).reverse()),
      mint: report1.mint,
      others: report1.others,
      solana: Object.fromEntries(Object.entries(report1.solana).reverse()),
      origin: {
        disputed: false,
        earliestPoolByNetwork: { eth: "2020-01-01T00:00:00Z", solana: null },
        detail: "Coingecko primary platform: ethereum",
        evidence: "coingecko-primary-platform",
        platform: "ethereum",
      },
      primaryPlatform: report1.primaryPlatform,
      group: report1.group,
      categories: report1.categories,
      priceUsd: report1.priceUsd,
      marketCapRank: report1.marketCapRank,
      marketCapUsd: report1.marketCapUsd,
      image: report1.image,
      name: report1.name,
      symbol: report1.symbol,
      id: report1.id,
    } as unknown as TokenReport;

    const h1 = hashReport(report1);
    const h2 = hashReport(report2);
    assert.equal(h1.length, 64);
    assert.equal(h1, h2);
  });
});
