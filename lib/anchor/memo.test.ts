import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatMemoLine, packMemos, parseMemo, parseMemoLine, selectUnanchored, type MemoEntry } from "./memo";

const H = (c: string) => c.repeat(64);
const entry = (coinId: string, h = "a"): MemoEntry => ({
  coinId,
  reportHash: H(h),
  generatedAt: "2026-12-10T08:37:22.958Z",
});

describe("memo lines", () => {
  it("round-trips through format and parse, including the colons in the timestamp", () => {
    const e = entry("wrapped-bitcoin");
    const line = formatMemoLine(e);
    assert.equal(line, `chaingravity:v1:wrapped-bitcoin:${H("a")}:2026-12-10T08:37:22.958Z`);
    assert.deepEqual(parseMemoLine(line), e);
  });

  it("rejects malformed input", () => {
    assert.equal(parseMemoLine("hello"), null);
    assert.equal(parseMemoLine("chaingravity:v1:link:nothex:2026"), null);
    assert.equal(parseMemoLine(`chaingravity:v2:link:${H("a")}:2026`), null);
    assert.throws(() => formatMemoLine({ ...entry("bad:id") }));
    assert.throws(() => formatMemoLine({ ...entry("ok"), reportHash: "xyz" }));
  });

  it("parses a multi-line memo and skips foreign lines", () => {
    const text = [formatMemoLine(entry("a")), "something else", formatMemoLine(entry("b", "b"))].join("\n");
    assert.deepEqual(parseMemo(text).map((e) => e.coinId), ["a", "b"]);
  });
});

describe("packMemos", () => {
  const lines = Array.from({ length: 10 }, (_, i) => formatMemoLine(entry(`token-number-${i}`)));

  it("keeps every memo within the byte limit and preserves order", () => {
    const groups = packMemos(lines, 500);
    for (const g of groups) {
      assert.ok(new TextEncoder().encode(g.join("\n")).length <= 500);
    }
    assert.deepEqual(groups.flat(), lines);
    assert.ok(groups.length > 1);
  });

  it("packs as many lines as fit", () => {
    const one = new TextEncoder().encode(lines[0]).length;
    const groups = packMemos(lines, one * 2 + 1);
    assert.equal(groups[0].length, 2);
    const tight = packMemos(lines, one * 2);
    assert.equal(tight[0].length, 1);
  });

  it("throws when one line alone is too long and returns [] for no lines", () => {
    assert.throws(() => packMemos(lines, 20));
    assert.deepEqual(packMemos([]), []);
  });
});

describe("selectUnanchored", () => {
  it("skips reports already anchored with the same hash, keeps changed and new ones", () => {
    const reports = [entry("a"), entry("b", "b"), entry("c", "c")];
    const anchored = { a: { reportHash: H("a") }, b: { reportHash: H("z") } };
    assert.deepEqual(selectUnanchored(reports, anchored).map((r) => r.coinId), ["b", "c"]);
  });
});
