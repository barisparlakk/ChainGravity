import { runSnapshotPipeline } from "../../lib/pipeline";

function fmtPct(v: number | null): string {
  if (v === null) return "null";
  return `${(v * 100).toFixed(2)}%`;
}

async function main(): Promise<void> {
  const startedAt = Date.now();
  const { index, reports } = await runSnapshotPipeline({
    onProgress: (msg) => {
      console.error(`[pipeline] ${msg}`);
    },
  });

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);

  console.log("=== ChainGravity Snapshot Summary ===");
  console.log(`Generated at: ${index.generatedAt} (${elapsedSec}s)`);
  console.log(
    `Universe: candidates=${index.universe.candidates}, included=${index.universe.included}, excluded=${index.universe.excluded.length}`,
  );
  console.log("Regime counts:");
  for (const [regime, count] of Object.entries(index.counts)) {
    console.log(`  ${regime}: ${count}`);
  }
  console.log(`Headline (${index.headline.scope}):`);
  console.log(`  ${index.headline.text}`);
  console.log(`Headline numbers: ${JSON.stringify(index.headline.numbers)}`);
  console.log(
    `Calls: coingecko=${index.calls.coingecko}, rpc=${index.calls.rpc}, failed=${index.calls.failed}`,
  );

  console.log("\n=== Sanity Checks ===");
  const bySymbol = new Map<string, typeof reports>();
  for (const r of reports) {
    const key = r.symbol.toUpperCase();
    const list = bySymbol.get(key) ?? [];
    list.push(r);
    bySymbol.set(key, list);
  }

  for (const sym of ["LINK", "SUSHI", "BAT", "BONK", "PENGU", "JUP"]) {
    const matches = bySymbol.get(sym) ?? [];
    if (matches.length === 0) {
      const excl = index.universe.excluded.filter(
        (e) => e.symbol.toUpperCase() === sym,
      );
      console.log(
        `  ${sym}: NOT INCLUDED${excl.length > 0 ? ` (excluded: ${excl.map((e) => `${e.id}: ${e.reason}`).join("; ")})` : ""}`,
      );
      continue;
    }
    for (const r of matches) {
      const bridgeDesc =
        r.mint?.bridge.kind === "wormhole-portal"
          ? `wormhole-portal(chain=${r.mint.bridge.originChainId}, matchesCG=${r.mint.bridge.matchesCoingecko}, addr=${r.mint.bridge.originAddress})`
          : r.mint?.bridge.kind === "authority"
            ? `authority(owner=${r.mint.bridge.authorityOwnerLabel ?? r.mint.bridge.authorityOwnerProgram ?? "none"})`
            : r.mint?.bridge.kind ?? "none";
      console.log(
        `  ${sym} (${r.id}): regime=${r.regime}, origin=${r.origin.platform ?? "null"}(${r.origin.evidence}), group=${r.group}, solLiqShare=${fmtPct(r.metrics.solLiquidityShare)}, solVol24hShare=${fmtPct(r.metrics.solVolumeShare24h)}, solLiqUsd=${r.solana.liquidityUsd}, bridge=${bridgeDesc}`,
      );
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.stack ?? err.message : String(err));
  process.exit(1);
});
