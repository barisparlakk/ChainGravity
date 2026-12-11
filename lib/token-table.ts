import type { HomeRow } from "@/components/home-rows";
import { formatRegime } from "./format";
import { regimeOrder } from "./presence";

export type SortKey =
  | "token"
  | "regime"
  | "liquidityShare"
  | "solLiquidity"
  | "volumeShare"
  | "holders"
  | "holderGrowth"
  | "mint"
  | "marketCap";
export type SortDir = "asc" | "desc";

/** Unmeasured values stay at the bottom in both directions. */
function compareNumber(a: number | null, b: number | null, dir: SortDir): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return dir === "asc" ? a - b : b - a;
}

export function mintLabel(row: HomeRow): string {
  switch (row.bridgeKind) {
    case "wormhole-portal":
      if (row.wormholeMatchesCoingecko === false) return "Wormhole, wrong contract";
      if (row.wormholeMatchesCoingecko === true) return "Wormhole, matches";
      return "Wormhole";
    case "fixed-supply":
      return "Fixed supply";
    case "authority":
      return "Issuer can mint";
    default:
      return "Not checked";
  }
}

export function sortRows(list: HomeRow[], key: SortKey, dir: SortDir): HomeRow[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...list].sort((a, b) => {
    let diff = 0;
    switch (key) {
      case "token":
        diff = a.symbol.localeCompare(b.symbol, "en", { sensitivity: "base" }) * sign;
        break;
      case "regime":
        diff = (regimeOrder(a.regime) - regimeOrder(b.regime)) * sign;
        break;
      case "mint":
        diff = mintLabel(a).localeCompare(mintLabel(b)) * sign;
        break;
      case "liquidityShare":
        diff = compareNumber(a.liquidityShare, b.liquidityShare, dir);
        break;
      case "solLiquidity":
        diff = compareNumber(a.solLiquidityUsd, b.solLiquidityUsd, dir);
        break;
      case "volumeShare":
        diff = compareNumber(a.volumeShare, b.volumeShare, dir);
        break;
      case "holders":
        diff = compareNumber(a.solHolders, b.solHolders, dir);
        break;
      case "holderGrowth":
        diff = compareNumber(a.holderGrowth90d, b.holderGrowth90d, dir);
        break;
      case "marketCap":
        diff = compareNumber(a.marketCapUsd, b.marketCapUsd, dir);
        break;
    }
    return diff || (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0) || a.id.localeCompare(b.id);
  });
}

function csvCell(value: string | number | null): string {
  if (value === null) return "";
  let str = String(value);
  // Keep spreadsheets from reading a token name as a formula.
  if (typeof value === "string" && /^[=+\-@]/.test(str)) str = `'${str}`;
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

const pct = (v: number | null) =>
  v === null || !Number.isFinite(v) ? null : Math.round(v * 10000) / 100;
const usd = (v: number | null) => (v === null ? null : Math.round(v));

const CSV_COLUMNS: [string, (r: HomeRow) => string | number | null][] = [
  ["Symbol", (r) => r.symbol],
  ["Name", (r) => r.name],
  ["Group", (r) => r.group],
  ["Regime", (r) => formatRegime(r.regime)],
  ["Origin", (r) => r.origin],
  ["OtherChains", (r) => r.otherChainCount],
  ["MarketCapUSD", (r) => usd(r.marketCapUsd)],
  ["SolanaLiquidityUSD", (r) => usd(r.solLiquidityUsd)],
  ["SolanaLiquiditySharePct", (r) => pct(r.liquidityShare)],
  ["SolanaVolume24hUSD", (r) => usd(r.solVolume24hUsd)],
  ["SolanaVolumeShare24hPct", (r) => pct(r.volumeShare)],
  ["SolanaHolders", (r) => r.solHolders],
  ["SolanaHolderSharePct", (r) => pct(r.holderShare)],
  ["SolanaHolderGrowth90dPct", (r) => pct(r.holderGrowth90d)],
  ["SolanaMint", (r) => mintLabel(r)],
];

export function toCsv(rows: HomeRow[]): string {
  return [
    CSV_COLUMNS.map(([name]) => name).join(","),
    ...rows.map((r) => CSV_COLUMNS.map(([, get]) => csvCell(get(r))).join(",")),
  ].join("\n");
}
