import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { classifyGroup } from "./group";

describe("classifyGroup", () => {
  it("LINK stays crypto despite RWA-flavoured categories", () => {
    assert.equal(
      classifyGroup([
        "Decentralized Finance (DeFi)",
        "Oracle",
        "Real World Assets (RWA)",
        "RWA Protocol",
        "Smart Contract Platform",
      ]),
      "crypto",
    );
  });

  it("WBTC is wrapped, not tokenized-asset", () => {
    assert.equal(
      classifyGroup(["Crypto-Backed Tokens", "Tokenized BTC", "Wrapped-Tokens"]),
      "wrapped",
    );
    assert.equal(classifyGroup(["Tokenized BTC"]), "wrapped");
  });

  it("PAXG is tokenized-asset", () => {
    assert.equal(
      classifyGroup(["Tokenized Assets", "Tokenized Gold", "Real World Assets (RWA)"]),
      "tokenized-asset",
    );
    assert.equal(classifyGroup(["Tokenized Stocks"]), "tokenized-asset");
    assert.equal(classifyGroup(["Tokenized Treasury Funds"]), "tokenized-asset");
    assert.equal(classifyGroup(["Tokenized ETF"]), "tokenized-asset");
    assert.equal(classifyGroup(["Solana xStocks Ecosystem"]), "tokenized-asset");
  });

  it("RWA-only categories are crypto", () => {
    assert.equal(classifyGroup(["Real World Assets (RWA)", "RWA Protocol"]), "crypto");
  });

  it("USDT is stablecoin", () => {
    assert.equal(
      classifyGroup(["Stablecoins", "USD Stablecoin", "Bridged-Tokens"]),
      "stablecoin",
    );
    assert.equal(classifyGroup(["Yield-Bearing Stablecoin"]), "stablecoin");
    assert.equal(classifyGroup(["Fiat-backed Stablecoin"]), "stablecoin");
  });

  it("a Stablecoin Issuer-only token is crypto", () => {
    assert.equal(classifyGroup(["Stablecoin Issuer"]), "crypto");
  });

  it("JITOSOL is liquid-staking", () => {
    assert.equal(
      classifyGroup(["Liquid Staking Tokens", "Liquid Staked SOL", "Solana Ecosystem"]),
      "liquid-staking",
    );
  });

  it("HYPE-like categories are crypto", () => {
    assert.equal(classifyGroup(["Layer 1 (L1)", "Perpetuals"]), "crypto");
    assert.equal(classifyGroup([]), "crypto");
  });

  it("respects priority order", () => {
    assert.equal(classifyGroup(["Wrapped-Tokens", "Tokenized Gold"]), "tokenized-asset");
    assert.equal(classifyGroup(["Bridged-Tokens", "Liquid Staking Tokens"]), "liquid-staking");
    assert.equal(classifyGroup(["Tokenized Gold", "Stablecoins"]), "stablecoin");
  });
});
