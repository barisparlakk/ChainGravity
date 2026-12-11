import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { pileTokens, presenceOf, presenceX } from "./presence";
import type { SnapshotIndex } from "./types";

describe("presenceOf", () => {
  it("takes the higher of liquidity and volume share", () => {
    assert.equal(presenceOf({ solLiquidityShare: 0.003, solVolumeShare24h: 0.37 }), 0.37);
    assert.equal(presenceOf({ solLiquidityShare: 0.4, solVolumeShare24h: null }), 0.4);
  });

  it("is null when neither share was measured", () => {
    assert.equal(presenceOf({ solLiquidityShare: null, solVolumeShare24h: null }), null);
  });

  it("puts every studied crypto token in the zone its regime names", () => {
    const file = path.join(process.cwd(), "data", "snapshot", "index.json");
    const index = JSON.parse(fs.readFileSync(file, "utf8")) as SnapshotIndex;
    const { ghostMaxShare, movedInMinShare } = index.thresholds;
    for (const t of index.tokens) {
      if (t.group !== "crypto" || t.regime === "solana-native" || t.flags.includes("fading")) continue;
      const p = presenceOf(t.metrics);
      if (p === null) continue;
      const zone = p < ghostMaxShare ? "ghost-bridge" : p < movedInMinShare ? "outpost" : "moved-in";
      assert.equal(zone, t.regime, t.id);
    }
  });
});

describe("pileTokens", () => {
  const cutoffs = [0.02, 0.25];
  const items = Array.from({ length: 40 }, (_, i) => ({
    id: `t${i}`,
    presence: (i / 39) ** 3,
    weight: i % 7,
  }));
  const cell = 0.04;
  const { positions } = pileTokens(items, cell, cutoffs);

  it("never overlaps two logos in a lane", () => {
    for (const a of positions) {
      for (const b of positions) {
        if (a.id === b.id || a.lane !== b.lane) continue;
        assert.ok(Math.abs(a.x - b.x) >= cell - 1e-6, `${a.id} and ${b.id}`);
      }
    }
  });

  it("never lets a logo straddle a cutoff", () => {
    for (const p of positions) {
      for (const c of cutoffs) {
        assert.ok(Math.abs(p.x - presenceX(c)) >= cell / 2 - 1e-9, p.id);
      }
    }
  });
});
