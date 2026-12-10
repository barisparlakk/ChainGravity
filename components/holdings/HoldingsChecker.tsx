"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { WalletProvider } from "@solana/wallet-adapter-react";
import type { HoldingsResponse } from "@/lib/holdings";
import {
  formatRegime,
  formatShare,
  formatUsd,
  formatUtcDateTime,
} from "@/lib/format";
import { Attribution } from "../Attribution";
import { RegimeMark } from "../RegimeMark";
import { TokenAvatar } from "../TokenAvatar";
import { WalletMenu } from "./WalletMenu";
import styles from "./Holdings.module.css";

interface HoldingsCheckerProps {
  studySize: number;
  ghostMaxShare: number;
  movedInMinShare: number;
}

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
  ghostMaxShare,
  movedInMinShare,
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
          <input
            id="wallet-address"
            name="address"
            type="text"
            className={styles.input}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            aria-describedby="wallet-hint"
          />
          <p id="wallet-hint" className={styles.hint}>
            A public address is enough. No signature and no payment is ever
            asked for.
          </p>
        </div>
        <div className={styles.actions}>
          <button
            type="submit"
            className={styles.primaryButton}
            disabled={state.status === "loading"}
          >
            {state.status === "loading" ? "Checking" : "Check tokens"}
          </button>
          <WalletMenu onAddress={onWalletAddress} />
        </div>
      </form>

      <div
        ref={resultsRef}
        className={styles.results}
        aria-live="polite"
        aria-busy={state.status === "loading"}
      >
        {state.status === "loading" && (
          <p className={styles.status}>
            Reading this wallet&apos;s token accounts from Solana.
          </p>
        )}

        {state.status === "error" && (
          <div className={styles.error} role="alert">
            <p className={styles.errorTitle}>The check did not finish</p>
            <p>{state.message}</p>
          </div>
        )}

        {state.status === "done" && (
          <Results
            data={state.data}
            ghostMaxShare={ghostMaxShare}
            movedInMinShare={movedInMinShare}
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
  ghostMaxShare,
  movedInMinShare,
}: {
  data: HoldingsResponse;
  studySize: number;
  ghostMaxShare: number;
  movedInMinShare: number;
}) {
  const pct = (v: number) =>
    `${Number.isInteger(v * 100) ? v * 100 : (v * 100).toFixed(1)}%`;
  const summary = regimeSentence(data);

  return (
    <section aria-labelledby="results-heading">
      <h2 id="results-heading" className={styles.resultsHeading}>
        {data.matched > 0
          ? `${data.matched} of your ${data.holdingCount} token ${plural(data.holdingCount, "holding", "holdings")} ${plural(data.matched, "is", "are")} in the study.`
          : data.holdingCount === 0
            ? "This wallet holds no tokens."
            : `None of this wallet's ${data.holdingCount} ${plural(data.holdingCount, "token is", "tokens are")} in the study.`}
      </h2>

      {data.matched > 0 ? (
        <>
          {summary && <p className={styles.summary}>{summary}</p>}
          <table className={styles.table}>
            <caption className="sr-only">
              Your tokens that are in the study, with how much of each
              token&apos;s DEX liquidity is on Solana
            </caption>
            <thead>
              <tr>
                <th scope="col">Token</th>
                <th scope="col">Regime</th>
                <th scope="col" className={styles.num}>
                  Solana share of liquidity
                </th>
                <th scope="col" className={styles.num}>
                  You hold
                </th>
                <th scope="col" className={styles.num}>
                  Value
                </th>
              </tr>
            </thead>
            <tbody>
              {data.holdings.map((h) => (
                <tr key={h.id} className={styles.row}>
                  <td className={styles.cellToken}>
                    <Link href={`/token/${h.id}`} className={styles.tokenLink}>
                      <TokenAvatar src={h.image} symbol={h.symbol} size={28} />
                      <span className={styles.tokenIdentity}>
                        <span className={styles.tokenSymbol}>{h.symbol}</span>
                        <span className={styles.tokenName}>{h.name}</span>
                      </span>
                    </Link>
                  </td>
                  <td className={styles.cellRegime}>
                    <span className={styles.regimeInline}>
                      <RegimeMark regime={h.regime} />
                      {formatRegime(h.regime)}
                    </span>
                    <span className={styles.bridge}>{h.bridge}</span>
                  </td>
                  <td className={`${styles.num} ${styles.cellShare}`}>
                    {formatShare(h.solLiquidityShare)}
                  </td>
                  <td className={`${styles.num} ${styles.cellAmount}`}>
                    <span className={styles.mobileLabel}>You hold </span>
                    {formatAmount(h.amount)}
                  </td>
                  <td className={`${styles.num} ${styles.cellValue}`}>
                    {h.valueUsd === null ? (
                      <span className={styles.muted}>No price</span>
                    ) : (
                      formatValue(h.valueUsd)
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={styles.definition}>
            Ghost bridge: Solana holds less than {pct(ghostMaxShare)} of the
            token&apos;s DEX liquidity. Moved in: {pct(movedInMinShare)} or
            more. Outpost: in between. These labels are ChainGravity&apos;s own
            definitions, not CoinGecko fields. Values use the snapshot price,
            not a live one.
          </p>
        </>
      ) : (
        <p className={styles.empty}>
          None of this wallet&apos;s tokens are in the study yet. The study
          covers {studySize} multi-chain tokens;{" "}
          <Link href="/">see the full list</Link>.
        </p>
      )}

      <p className={styles.provenance}>
        Balances read from Solana mainnet at slot{" "}
        {data.slot === null ? "unknown" : data.slot.toLocaleString("en-US")},{" "}
        {formatUtcDateTime(data.checkedAt)}. Regimes and prices come from the
        snapshot taken {formatUtcDateTime(data.snapshotGeneratedAt)}.
      </p>
      <Attribution kind="both" />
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
