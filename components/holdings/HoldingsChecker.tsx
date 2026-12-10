"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { WalletProvider } from "@solana/wallet-adapter-react";
import type { HoldingsResponse } from "@/lib/holdings";
import type { Regime } from "@/lib/types";
import {
  formatAddress,
  formatExactInt,
  formatRegimeRule,
  formatShare,
  formatUsd,
  formatUtcDateTime,
  type RegimeRuleThresholds,
} from "@/lib/format";
import { Attribution } from "../Attribution";
import { RegimeBadge } from "../RegimeMark";
import { TokenAvatar } from "../TokenAvatar";
import { WalletMenu } from "./WalletMenu";
import styles from "./Holdings.module.css";

interface HoldingsCheckerProps {
  studySize: number;
  thresholds: RegimeRuleThresholds;
  counts: Record<Regime, number>;
}

const EXAMPLE_WALLET = "7YRKyGCHBJYAE2uyAGRDiz5WNq68FPzh2uDvDaYv1cNE";
const PREVIEW_REGIMES: readonly Regime[] = [
  "ghost-bridge",
  "outpost",
  "moved-in",
];

type State =
  | { status: "idle" }
  | { status: "loading"; address: string }
  | { status: "done"; data: HoldingsResponse }
  | { status: "error"; message: string };

const NO_WALLETS: never[] = [];

function formatAmount(value: number): string {
  if (value < 0.0001) return "<0.0001";
  if (value < 1) {
    return value.toLocaleString("en-US", { maximumSignificantDigits: 2 });
  }
  return value.toLocaleString("en-US", {
    maximumFractionDigits: value >= 1000 ? 0 : 2,
  });
}

function formatValue(value: number): string {
  if (value < 0.01) return "<$0.01";
  if (value < 1) return `$${value.toFixed(2)}`;
  return formatUsd(value);
}

function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

function shareBarPercent(share: number | null): number {
  if (share === null || !Number.isFinite(share) || share <= 0) return 0;
  return Math.max(4, Math.min(100, share * 100));
}

/** "2 are ghost bridges, 1 is an outpost and 1 moved in." Counts come from the response. */
function regimeSentence(data: HoldingsResponse): string {
  const count = (r: string) =>
    data.holdings.filter((h) => h.regime === r).length;
  const parts: string[] = [];
  const ghost = count("ghost-bridge");
  const outpost = count("outpost");
  const moved = count("moved-in");
  const native = count("solana-native");
  const unknown = count("insufficient-data");
  if (ghost)
    parts.push(
      `${ghost} ${plural(ghost, "is a ghost bridge", "are ghost bridges")}`,
    );
  if (outpost)
    parts.push(
      `${outpost} ${plural(outpost, "is an outpost", "are outposts")}`,
    );
  if (moved)
    parts.push(`${moved} ${plural(moved, "has moved in", "have moved in")}`);
  if (native) parts.push(`${native} started on Solana`);
  if (unknown)
    parts.push(
      `${unknown} ${plural(unknown, "has too little data", "have too little data")}`,
    );
  if (parts.length === 0) return "";
  const last = parts.pop() as string;
  const joined = parts.length ? `${parts.join(", ")} and ${last}` : last;
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)}.`;
}

function CheckerBody({
  studySize,
  thresholds,
  counts,
}: HoldingsCheckerProps) {
  const [address, setAddress] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });
  const latest = useRef(0);
  const resultsRef = useRef<HTMLDivElement>(null);

  const run = useCallback(async (raw: string) => {
    const value = raw.trim();
    if (!value) {
      setState({
        status: "error",
        message: "Paste a Solana wallet address first, or connect a wallet.",
      });
      return;
    }
    const ticket = ++latest.current;
    setState({ status: "loading", address: value });
    try {
      window.history.replaceState(
        null,
        "",
        `/holdings?address=${encodeURIComponent(value)}`,
      );
    } catch {
      /* the address in the URL is a convenience only */
    }
    try {
      const res = await fetch(`/api/holdings/${encodeURIComponent(value)}`);
      const body = (await res.json()) as HoldingsResponse | { error?: string };
      if (ticket !== latest.current) return;
      if (!res.ok || !("holdings" in body)) {
        const message =
          "error" in body && body.error
            ? body.error
            : "The check failed. Wait a minute and try again.";
        setState({ status: "error", message });
        return;
      }
      setState({ status: "done", data: body });
    } catch {
      if (ticket !== latest.current) return;
      setState({
        status: "error",
        message:
          "Could not reach the server. Check your connection and try again.",
      });
    }
  }, []);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("address");
    if (fromUrl) {
      setAddress(fromUrl);
      void run(fromUrl);
    }
  }, [run]);

  const onWalletAddress = useCallback(
    (a: string) => {
      setAddress(a);
      void run(a);
    },
    [run],
  );

  return (
    <>
      <section className={styles.consoleCard} aria-label="Wallet lookup">
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            void run(address);
          }}
        >
          <div className={styles.field}>
            <label htmlFor="wallet-address" className={styles.label}>
              Solana wallet address
            </label>
            <div className={styles.inputRow}>
              <input
                id="wallet-address"
                name="address"
                type="text"
                className={`${styles.input} mono`}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Paste a base58 Solana address (e.g. 9xQeWvG8…)"
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                aria-describedby="wallet-hint"
              />
              <div className={styles.actions}>
                <button
                  type="submit"
                  className={styles.primaryButton}
                  disabled={state.status === "loading"}
                >
                  {state.status === "loading" ? "Checking…" : "Check wallet"}
                </button>
                <WalletMenu onAddress={onWalletAddress} />
              </div>
            </div>
            <p id="wallet-hint" className={styles.hint}>
              Public address only. Balances are fetched from Solana mainnet via
              read-only RPC. No signature or payment is ever requested.
            </p>
          </div>
        </form>
      </section>

      <div
        ref={resultsRef}
        className={styles.results}
        aria-live="polite"
        aria-busy={state.status === "loading"}
      >
        {state.status === "idle" && (
          <section
            className={styles.idleCard}
            aria-labelledby="idle-preview-heading"
          >
            <div className={styles.idleHeader}>
              <h2 id="idle-preview-heading" className={styles.idleHeading}>
                What you&apos;ll see
              </h2>
              <Link href="/methods" className={styles.idleMethodsLink}>
                Read full methodology
              </Link>
            </div>

            <ul className={styles.idleRegimeList}>
              {PREVIEW_REGIMES.map((regime) => {
                const count = counts[regime] ?? 0;
                return (
                  <li key={regime} className={styles.idleRegimeRow}>
                    <div className={styles.idleRegimeBadge}>
                      <RegimeBadge regime={regime} />
                    </div>
                    <p className={styles.idleRegimeRule}>
                      {formatRegimeRule(regime, thresholds)}
                    </p>
                    <span className={`${styles.idleRegimeCount} mono tabular`}>
                      {formatExactInt(count)}{" "}
                      {plural(count, "study token", "study tokens")}
                    </span>
                  </li>
                );
              })}
            </ul>

            <div className={styles.idleExampleBar}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => {
                  setAddress(EXAMPLE_WALLET);
                  void run(EXAMPLE_WALLET);
                }}
              >
                Try an example wallet
              </button>
              <p className={styles.idleExampleNote}>
                Example public address (
                <span className="mono">
                  {formatAddress(EXAMPLE_WALLET, 6, 4)}
                </span>
                ), no relation to ChainGravity.
              </p>
            </div>
          </section>
        )}

        {state.status === "loading" && (
          <div className={styles.loadingCard}>
            <span className={styles.loadingDot} aria-hidden="true" />
            <div>
              <p className={styles.loadingTitle}>
                Reading token accounts from Solana mainnet…
              </p>
              <p className={styles.loadingSub}>
                Scanning{" "}
                <span className="mono">{formatAddress(state.address, 8, 6)}</span>{" "}
                against {formatExactInt(studySize)} multi-chain study tokens.
              </p>
            </div>
          </div>
        )}

        {state.status === "error" && (
          <div className={styles.error} role="alert">
            <p className={styles.errorTitle}>Wallet lookup did not complete</p>
            <p className={styles.errorBody}>{state.message}</p>
          </div>
        )}

        {state.status === "done" && (
          <Results
            data={state.data}
            thresholds={thresholds}
            studySize={studySize}
          />
        )}
      </div>
    </>
  );
}

function Results({
  data,
  studySize,
  thresholds,
}: {
  data: HoldingsResponse;
  studySize: number;
  thresholds: RegimeRuleThresholds;
}) {
  const summary = regimeSentence(data);

  const ghostHoldings = data.holdings.filter(
    (h) => h.regime === "ghost-bridge",
  );
  const ghostCount = ghostHoldings.length;
  const ghostPriced = ghostHoldings.filter((h) => h.valueUsd !== null);
  const ghostValueUsd =
    ghostPriced.length > 0
      ? ghostPriced.reduce((sum, h) => sum + (h.valueUsd ?? 0), 0)
      : null;

  const pricedHoldings = data.holdings.filter((h) => h.valueUsd !== null);
  const unpricedCount = data.holdings.length - pricedHoldings.length;
  const totalValueUsd =
    pricedHoldings.length > 0
      ? pricedHoldings.reduce((sum, h) => sum + (h.valueUsd ?? 0), 0)
      : null;

  return (
    <section
      aria-labelledby="results-heading"
      className={styles.resultsSection}
    >
      <div className={styles.resultsHeader}>
        <div className={styles.resultsHeaderCopy}>
          <h2 id="results-heading" className={styles.resultsHeading}>
            {data.matched > 0
              ? `${data.matched} of ${data.holdingCount} wallet ${plural(data.holdingCount, "token", "tokens")} matched in study`
              : data.holdingCount === 0
                ? "This wallet holds no SPL tokens"
                : `0 of ${data.holdingCount} wallet ${plural(data.holdingCount, "token", "tokens")} matched in study`}
          </h2>
          {summary && <p className={styles.summary}>{summary}</p>}
        </div>
        <span className={`${styles.addressBadge} mono`}>
          {formatAddress(data.address, 6, 6)}
        </span>
      </div>

      <dl className={styles.kpiStrip}>
        <div className={styles.kpiCard}>
          <dt className={styles.kpiLabel}>Matched study tokens</dt>
          <dd className={`${styles.kpiValue} tabular`}>
            {formatExactInt(data.matched)}
          </dd>
          <dd className={styles.kpiSub}>
            {data.holdingCount === 0
              ? "No non-zero SPL balances"
              : `of ${formatExactInt(data.holdingCount)} non-zero wallet ${plural(data.holdingCount, "token", "tokens")}`}
          </dd>
        </div>

        <div
          className={`${styles.kpiCard} ${ghostCount > 0 ? styles.kpiCardDanger : styles.kpiCardSafe}`}
        >
          <dt className={styles.kpiLabel}>Ghost bridge exposure</dt>
          <dd
            className={`${styles.kpiValue} tabular ${ghostCount > 0 ? styles.kpiDangerText : styles.kpiSafeText}`}
          >
            {ghostCount > 0
              ? `${formatExactInt(ghostCount)} ${plural(ghostCount, "token", "tokens")}`
              : "0 tokens"}
          </dd>
          <dd className={styles.kpiSub}>
            {ghostCount > 0
              ? ghostValueUsd !== null
                ? `${formatValue(ghostValueUsd)} at snapshot prices`
                : "No snapshot price available"
              : "No matched tokens in ghost bridge regime"}
          </dd>
        </div>

        <div className={styles.kpiCard}>
          <dt className={styles.kpiLabel}>Tracked snapshot value</dt>
          <dd className={`${styles.kpiValue} tabular`}>
            {totalValueUsd === null ? "—" : formatValue(totalValueUsd)}
          </dd>
          <dd className={styles.kpiSub}>
            {data.matched === 0
              ? "No study tokens to price"
              : unpricedCount > 0
                ? `Snapshot prices (${unpricedCount} unpriced)`
                : "Valued at study snapshot prices"}
          </dd>
        </div>
      </dl>

      {data.matched > 0 ? (
        <>
          <div className={styles.tableCard}>
            <table className={styles.table}>
              <caption className="sr-only">
                Your tokens that are in the study, with how much of each
                token&apos;s DEX liquidity is on Solana
              </caption>
              <thead>
                <tr>
                  <th scope="col">Token</th>
                  <th scope="col">Status</th>
                  <th scope="col" className={styles.num}>
                    Solana liquidity share
                  </th>
                  <th scope="col" className={styles.num}>
                    Balance
                  </th>
                  <th scope="col" className={styles.num}>
                    Snapshot value
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.holdings.map((h) => {
                  const barPct = shareBarPercent(h.solLiquidityShare);
                  return (
                    <tr key={h.id} className={styles.row}>
                      <td className={styles.cellToken}>
                        <Link
                          href={`/token/${h.id}`}
                          className={styles.tokenLink}
                        >
                          <TokenAvatar
                            src={h.image}
                            symbol={h.symbol}
                            size={28}
                          />
                          <span className={styles.tokenIdentity}>
                            <span className={styles.tokenSymbol}>
                              {h.symbol}
                            </span>
                            <span className={styles.tokenName}>{h.name}</span>
                          </span>
                        </Link>
                      </td>
                      <td className={styles.cellRegime}>
                        <div className={styles.statusStack}>
                          <RegimeBadge regime={h.regime} />
                          <span className={styles.bridge}>{h.bridge}</span>
                        </div>
                      </td>
                      <td className={`${styles.num} ${styles.cellShare}`}>
                        <div className={styles.shareMeter}>
                          <span
                            className={styles.shareTrack}
                            aria-hidden="true"
                          >
                            <span
                              className={styles.shareFill}
                              data-regime={h.regime}
                              style={{ width: `${barPct}%` }}
                            />
                          </span>
                          <span className={`${styles.sharePct} mono tabular`}>
                            {formatShare(h.solLiquidityShare)}
                          </span>
                        </div>
                      </td>
                      <td className={`${styles.num} ${styles.cellAmount}`}>
                        <span className={styles.mobileLabel}>Balance</span>
                        <span className="mono tabular">
                          {formatAmount(h.amount)}
                        </span>
                      </td>
                      <td className={`${styles.num} ${styles.cellValue}`}>
                        <span className={styles.mobileLabel}>
                          Snapshot value
                        </span>
                        {h.valueUsd === null ? (
                          <span className={styles.muted}>No price</span>
                        ) : (
                          <span className="mono tabular">
                            {formatValue(h.valueUsd)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className={styles.definition}>
            Ghost bridge: {formatRegimeRule("ghost-bridge", thresholds)} Moved
            in: {formatRegimeRule("moved-in", thresholds)} Outpost:{" "}
            {formatRegimeRule("outpost", thresholds)} These labels are
            ChainGravity&apos;s own definitions, not CoinGecko fields. Values
            use the snapshot price, not a live quote.
          </p>
        </>
      ) : (
        <div className={styles.emptyCard}>
          <p className={styles.emptyTitle}>
            {data.holdingCount === 0
              ? "No token accounts with a positive balance were found."
              : "None of this wallet's tokens are in the current study."}
          </p>
          <p className={styles.emptyBody}>
            The active snapshot tracks {formatExactInt(studySize)} multi-chain
            tokens with verified Solana mints.{" "}
            <Link href="/">Browse the full token index</Link> or paste another
            Solana address above.
          </p>
        </div>
      )}

      <div className={styles.provenanceBox}>
        <p className={styles.provenance}>
          Balances read from Solana mainnet at slot{" "}
          <span className="mono tabular">
            {data.slot === null ? "unknown" : data.slot.toLocaleString("en-US")}
          </span>{" "}
          on{" "}
          <span className="mono">{formatUtcDateTime(data.checkedAt)}</span>.
          Regimes and snapshot prices are from{" "}
          <span className="mono">
            {formatUtcDateTime(data.snapshotGeneratedAt)}
          </span>
          .
        </p>
        <Attribution kind="both" />
      </div>
    </section>
  );
}

export function HoldingsChecker(props: HoldingsCheckerProps) {
  // The wallet provider mounts only on this page. wallets={[]} relies on Wallet Standard detection.
  return (
    <WalletProvider
      wallets={NO_WALLETS}
      autoConnect={false}
      onError={() => undefined}
    >
      <CheckerBody {...props} />
    </WalletProvider>
  );
}
