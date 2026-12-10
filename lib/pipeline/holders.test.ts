import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildHolderStats, downsampleWeekly } from "./holders";

function dayIso(daysFromEpoch: number): string {
  return new Date(daysFromEpoch * 86_400_000).toISOString();
}

describe("HolderStats", () => {
  it("computes latest, firstAt, d30, d90, and downsamples to <= 1 point per 7 days keeping latest", () => {
    // 100 daily points: day 20000 .. 20099
    const raw: Array<[string, number]> = [];
    for (let i = 0; i < 100; i++) {
      raw.push([dayIso(20000 + i), 1000 + i * 10]);
    }

    const stats = buildHolderStats(raw);
    assert.ok(stats);
    assert.equal(stats.firstAt, dayIso(20000));
    assert.equal(stats.latestAt, dayIso(20099));
    assert.equal(stats.latest, 1990);
    // latest is day 20099 -> -30d is day 20069 (i=69) -> 1690
    assert.equal(stats.d30, 1690);
    // -90d is day 20009 (i=9) -> 1090
    assert.equal(stats.d90, 1090);

    // Downsampled series: latest point must be kept, oldest first, every gap >= 7 days
    assert.equal(stats.series[stats.series.length - 1][0], dayIso(20099));
    assert.equal(stats.series[stats.series.length - 1][1], 1990);
    for (let i = 1; i < stats.series.length; i++) {
      const gap = Date.parse(stats.series[i][0]) - Date.parse(stats.series[i - 1][0]);
      assert.ok(gap >= 7 * 86_400_000, `gap ${gap} < 7d at index ${i}`);
    }
  });

  it("returns null for d30/d90 when series does not reach back far enough", () => {
    const raw: Array<[string, number]> = [
      [dayIso(20050), 100],
      [dayIso(20060), 150],
      [dayIso(20090), 200],
    ];
    const stats = buildHolderStats(raw);
    assert.ok(stats);
    // latest is day 20090; -30d is 20060 -> 150; -90d is 20000 -> null
    assert.equal(stats.d30, 150);
    assert.equal(stats.d90, null);
  });

  it("picks the last point strictly at or before latestAt - 30d / - 90d when exact day is missing", () => {
    const raw: Array<[string, number]> = [
      [dayIso(20005), 500],
      [dayIso(20008), 520],
      [dayIso(20012), 550],
      [dayIso(20068), 800],
      [dayIso(20071), 850],
      [dayIso(20100), 1000],
    ];
    const stats = buildHolderStats(raw);
    assert.ok(stats);
    // target d30 = 20070 -> last <= 20070 is 20068 (800)
    assert.equal(stats.d30, 800);
    // target d90 = 20010 -> last <= 20010 is 20008 (520)
    assert.equal(stats.d90, 520);
  });

  it("handles unsorted input, numeric strings, and empty input", () => {
    assert.equal(buildHolderStats([]), null);
    assert.equal(buildHolderStats(undefined), null);

    const stats = buildHolderStats([
      [dayIso(20010), "250"],
      [dayIso(20000), "100"],
    ]);
    assert.ok(stats);
    assert.equal(stats.firstAt, dayIso(20000));
    assert.equal(stats.latest, 250);
    assert.equal(stats.d30, null);
    assert.equal(stats.d90, null);
  });

  it("downsampleWeekly returns single latest point when span < 7d", () => {
    const pts: Array<[string, number]> = [
      [dayIso(20000), 10],
      [dayIso(20003), 20],
      [dayIso(20005), 30],
    ];
    assert.deepEqual(downsampleWeekly(pts), [[dayIso(20005), 30]]);
  });
});
