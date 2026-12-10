import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { SolanaMintCheck } from "../types";
import { resolveOrigin } from "./origin";

function wormholeMint(originChainId: number, originChainName: string | null): SolanaMintCheck {
  return {
    mint: "Mint111",
    program: "spl-token",
    supplyRaw: "100",
    decimals: 6,
    supply: 0.0001,
    mintAuthority: "BCD75RNBHrJJpW4dXVagL5mPjzRLnVZq4YirJdjEYMV7",
    freezeAuthority: null,
    bridge: {
      kind: "wormhole-portal",
      originChainId,
      originChainName,
      originAddress: "0x6b3595068778dd592e39a122f4f5a5cf09c90fe2",
      matchesCoingecko: true,
    },
    supplyValueUsd: 10,
    slot: 1,
    checkedAt: "2026-12-10T00:00:00.000Z",
    error: null,
  };
}

describe("resolveOrigin", () => {
  it("prefers wormhole-meta over coingecko primaryPlatform and earliest-pool", () => {
    const origin = resolveOrigin({
      mint: wormholeMint(2, "Ethereum"),
      primaryPlatform: "solana",
      earliestPoolByNetwork: {
        solana: "2023-01-01T00:00:00Z",
        eth: "2020-09-01T00:00:00Z",
      },
      networkToPlatform: { solana: "solana", eth: "ethereum" },
    });
    assert.equal(origin.evidence, "wormhole-meta");
    assert.equal(origin.platform, "ethereum");
    assert.equal(origin.disputed, false);
  });

  it("marks disputed when earliest pool disagrees on is-it-Solana", () => {
    const origin = resolveOrigin({
      mint: null,
      primaryPlatform: "ethereum",
      earliestPoolByNetwork: {
        solana: "2021-01-01T00:00:00Z",
        eth: "2022-06-01T00:00:00Z",
      },
      networkToPlatform: { solana: "solana", eth: "ethereum" },
    });
    assert.equal(origin.evidence, "coingecko-primary-platform");
    assert.equal(origin.platform, "ethereum");
    assert.equal(origin.disputed, true);
  });

  it("does NOT mark disputed if only one side has pool dates", () => {
    const origin = resolveOrigin({
      mint: null,
      primaryPlatform: "ethereum",
      earliestPoolByNetwork: {
        solana: "2021-01-01T00:00:00Z",
        eth: null,
      },
      networkToPlatform: { solana: "solana", eth: "ethereum" },
    });
    assert.equal(origin.disputed, false);
  });

  it("falls back to earliest-pool when primaryPlatform is null", () => {
    const origin = resolveOrigin({
      mint: null,
      primaryPlatform: null,
      earliestPoolByNetwork: {
        solana: "2024-01-01T00:00:00Z",
        eth: "2021-05-15T00:00:00Z",
      },
      networkToPlatform: { solana: "solana", eth: "ethereum" },
    });
    assert.equal(origin.evidence, "earliest-pool");
    assert.equal(origin.platform, "ethereum");
    assert.equal(origin.disputed, false);
  });

  it("falls back to unknown when no evidence exists", () => {
    const origin = resolveOrigin({
      mint: null,
      primaryPlatform: null,
      earliestPoolByNetwork: { solana: null, eth: null },
      networkToPlatform: { solana: "solana", eth: "ethereum" },
    });
    assert.equal(origin.evidence, "unknown");
    assert.equal(origin.platform, null);
    assert.equal(origin.disputed, false);
  });
});
