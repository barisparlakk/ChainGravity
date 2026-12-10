import type { Group } from "../types";

const TOKENIZED_EXACT: ReadonlySet<string> = new Set(
  [
    "Tokenized Stocks",
    "Tokenized Gold",
    "Tokenized Silver",
    "Tokenized Commodities",
    "Tokenized Assets",
    "Ondo Tokenized Assets",
  ].map((c) => c.toLowerCase()),
);

const LIQUID_STAKING_EXACT: ReadonlySet<string> = new Set(
  [
    "Liquid Staking Tokens",
    "Liquid Staking",
    "Liquid Restaking Tokens",
    "Liquid Staked SOL",
    "Liquid Staked ETH",
  ].map((c) => c.toLowerCase()),
);

const WRAPPED_EXACT: ReadonlySet<string> = new Set(
  ["Wrapped-Tokens", "Bridged-Tokens", "Tokenized BTC", "Crypto-Backed Tokens"].map(
    (c) => c.toLowerCase(),
  ),
);

function isStablecoin(category: string): boolean {
  return /stablecoin/i.test(category) && !/issuer/i.test(category);
}

function isTokenizedAsset(category: string): boolean {
  const c = category.trim().toLowerCase();
  return (
    TOKENIZED_EXACT.has(c) ||
    c.startsWith("tokenized treasury") ||
    c.startsWith("tokenized etf") ||
    c.includes("xstocks")
  );
}

function isLiquidStaking(category: string): boolean {
  return LIQUID_STAKING_EXACT.has(category.trim().toLowerCase());
}

function isWrapped(category: string): boolean {
  return WRAPPED_EXACT.has(category.trim().toLowerCase());
}

const GROUP_RULES: ReadonlyArray<{
  group: Group;
  test: (category: string) => boolean;
}> = [
  { group: "stablecoin", test: isStablecoin },
  { group: "tokenized-asset", test: isTokenizedAsset },
  { group: "liquid-staking", test: isLiquidStaking },
  { group: "wrapped", test: isWrapped },
];

/**
 * Maps Coingecko category names to a group. Matching is on exact category
 * names (not loose substrings); the first rule that matches any category wins.
 */
export function classifyGroup(categories: readonly string[]): Group {
  for (const rule of GROUP_RULES) {
    if (categories.some(rule.test)) return rule.group;
  }
  return "crypto";
}
