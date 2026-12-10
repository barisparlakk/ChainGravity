import { formatBridgeShort } from "./format";
import type { Regime, TokenSummary } from "./types";

/** One parsed token account, reduced to what matching needs. */
export interface TokenAccountBalance {
  mint: string;
  amount: number;
}

export interface HoldingMatch {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  regime: Regime;
  solLiquidityShare: number | null;
  amount: number;
  /** amount × the snapshot price; null when the snapshot has no price */
  valueUsd: number | null;
  priceUsd: number | null;
  bridgeKind: "wormhole-portal" | "fixed-supply" | "authority" | null;
  /** the mint check in plain words, e.g. "Fixed supply" */
  bridge: string;
}

export interface HoldingsResponse {
  address: string;
  checkedAt: string;
  slot: number | null;
  tokenAccounts: number;
  /** distinct mints with a non-zero balance */
  holdingCount: number;
  matched: number;
  /** size of the study, for the empty state */
  studySize: number;
  snapshotGeneratedAt: string;
  sources: string[];
  holdings: HoldingMatch[];
}

/** Pull `{mint, amount}` out of a jsonParsed getTokenAccountsByOwner result. Malformed entries are skipped. */
export function parseTokenAccounts(value: unknown): TokenAccountBalance[] {
  if (!Array.isArray(value)) return [];
  const out: TokenAccountBalance[] = [];
  for (const entry of value) {
    const info = (
      entry as { account?: { data?: { parsed?: { info?: unknown } } } }
    )?.account?.data?.parsed?.info as
      | {
          mint?: unknown;
          tokenAmount?: { uiAmount?: unknown; uiAmountString?: unknown };
        }
      | undefined;
    if (!info || typeof info.mint !== "string") continue;
    const ta = info.tokenAmount;
    let amount: number | null = null;
    if (typeof ta?.uiAmount === "number") amount = ta.uiAmount;
    else if (typeof ta?.uiAmountString === "string")
      amount = Number(ta.uiAmountString);
    if (amount === null || !Number.isFinite(amount)) continue;
    out.push({ mint: info.mint, amount });
  }
  return out;
}

/** Sum balances per mint (a wallet can hold several accounts of one mint) and drop zero balances. */
export function aggregateByMint(
  accounts: TokenAccountBalance[],
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const a of accounts) {
    totals.set(a.mint, (totals.get(a.mint) ?? 0) + a.amount);
  }
  for (const [mint, amount] of totals) {
    if (!(amount > 0)) totals.delete(mint);
  }
  return totals;
}

/** Keep only mints that are the Solana address of a study token. Largest dollar value first, then by symbol. */
export function matchHoldings(
  balances: Map<string, number>,
  tokens: TokenSummary[],
): HoldingMatch[] {
  const byMint = new Map<string, TokenSummary>();
  for (const t of tokens) {
    if (t.solana.address) byMint.set(t.solana.address, t);
  }
  const out: HoldingMatch[] = [];
  for (const [mint, amount] of balances) {
    const t = byMint.get(mint);
    if (!t) continue;
    out.push({
      id: t.id,
      symbol: t.symbol,
      name: t.name,
      image: t.image,
      regime: t.regime,
      solLiquidityShare: t.metrics.solLiquidityShare,
      amount,
      valueUsd: t.priceUsd === null ? null : amount * t.priceUsd,
      priceUsd: t.priceUsd,
      bridgeKind: t.mint && !t.mint.error ? t.mint.bridge.kind : null,
      bridge: formatBridgeShort(t.mint),
    });
  }
  out.sort((a, b) => {
    if (
      a.valueUsd !== null &&
      b.valueUsd !== null &&
      a.valueUsd !== b.valueUsd
    ) {
      return b.valueUsd - a.valueUsd;
    }
    if ((a.valueUsd === null) !== (b.valueUsd === null))
      return a.valueUsd === null ? 1 : -1;
    return a.symbol.localeCompare(b.symbol);
  });
  return out;
}
