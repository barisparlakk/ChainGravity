import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregateByMint, matchHoldings, parseTokenAccounts } from "./holdings";
import type { TokenSummary } from "./types";

function token(
  id: string,
  mint: string,
  priceUsd: number | null,
): TokenSummary {
  return {
    id,
    symbol: id,
    name: `Token ${id}`,
    image: null,
    priceUsd,
    regime: "ghost-bridge",
    metrics: { solLiquidityShare: 0.01 },
    mint: { error: null, bridge: { kind: "fixed-supply" } },
    solana: { address: mint },
  } as unknown as TokenSummary;
}

const account = (mint: string, uiAmount: number) => ({
  account: { data: { parsed: { info: { mint, tokenAmount: { uiAmount } } } } },
});

test("parseTokenAccounts reads mint and uiAmount and skips malformed entries", () => {
  const parsed = parseTokenAccounts([
    account("A", 2.5),
    { account: {} },
    null,
    account("B", 0),
  ]);
  assert.deepEqual(parsed, [
    { mint: "A", amount: 2.5 },
    { mint: "B", amount: 0 },
  ]);
  assert.deepEqual(parseTokenAccounts(undefined), []);
});

test("aggregateByMint sums accounts of one mint", () => {
  const totals = aggregateByMint([
    { mint: "A", amount: 1.5 },
    { mint: "B", amount: 4 },
    { mint: "A", amount: 2 },
  ]);
  assert.equal(totals.get("A"), 3.5);
  assert.equal(totals.get("B"), 4);
});

test("aggregateByMint drops zero balances", () => {
  const totals = aggregateByMint([
    { mint: "A", amount: 0 },
    { mint: "B", amount: 1 },
  ]);
  assert.equal(totals.has("A"), false);
  assert.equal(totals.size, 1);
});

test("matchHoldings ignores mints outside the study", () => {
  const matches = matchHoldings(
    new Map([
      ["MINT_A", 10],
      ["UNKNOWN", 99],
    ]),
    [token("a", "MINT_A", 2), token("b", "MINT_B", 1)],
  );
  assert.equal(matches.length, 1);
  assert.equal(matches[0].id, "a");
  assert.equal(matches[0].amount, 10);
  assert.equal(matches[0].valueUsd, 20);
  assert.equal(matches[0].bridgeKind, "fixed-supply");
  assert.equal(matches[0].bridge, "Fixed supply");
});

test("matchHoldings gives null value when the price is null and sorts it last", () => {
  const matches = matchHoldings(
    new Map([
      ["MINT_A", 10],
      ["MINT_B", 1],
    ]),
    [token("a", "MINT_A", null), token("b", "MINT_B", 5)],
  );
  assert.deepEqual(
    matches.map((m) => [m.id, m.valueUsd]),
    [
      ["b", 5],
      ["a", null],
    ],
  );
});
