import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatPrice, formatRegimeRule, formatUsd, formatUtcDate } from "./format";

const THRESHOLDS = { ghostMaxShare: 0.02, movedInMinShare: 0.25, fadingHolderDrop: -0.1 };

describe("formatPrice", () => {
  it("keeps significant digits for micro-priced tokens", () => {
    assert.equal(formatPrice(0.00000002151), "$0.00000002151");
    assert.equal(formatPrice(0.00001234), "$0.00001234");
  });

  it("leaves ordinary prices unchanged", () => {
    assert.equal(formatPrice(7.43), "$7.43");
    assert.equal(formatPrice(0.001234), "$0.001234");
    assert.equal(formatPrice(0), "$0");
  });
});

describe("formatUsd", () => {
  it("collapses sub-dollar amounts", () => {
    assert.equal(formatUsd(0.3513), "<$1");
    assert.equal(formatUsd(0), "$0");
    assert.equal(formatUsd(73_300), "$73.3K");
  });
});

describe("formatUtcDate", () => {
  it("treats the Unix epoch placeholder as unknown", () => {
    assert.equal(formatUtcDate("1970-01-01T00:00:00Z"), "Unknown");
    assert.equal(formatUtcDate("2021-12-29T12:35:14Z"), "29 Dec 2021");
  });
});

describe("formatRegimeRule", () => {
  it("states liquidity and volume for ghost bridges and moved-in tokens", () => {
    for (const regime of ["ghost-bridge", "moved-in"] as const) {
      const rule = formatRegimeRule(regime, THRESHOLDS);
      assert.match(rule, /DEX liquidity/);
      assert.match(rule, /24h DEX volume/);
    }
    assert.match(formatRegimeRule("moved-in", THRESHOLDS), /10% in 90 days/);
  });
});
