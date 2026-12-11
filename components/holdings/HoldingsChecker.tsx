"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { WalletProvider } from "@solana/wallet-adapter-react";
import type { HoldingsResponse } from "@/lib/holdings";
import {
  formatAddress,
  formatExactInt,
  formatShare,
  formatUsd,
  formatUtcDateTime,
  type RegimeRuleThresholds,
} from "@/lib/format";
import { pileTokens } from "@/lib/presence";
import { Attribution } from "../Attribution";
import { PresenceStrip } from "../PresenceStrip";
import { RegimeLabel } from "../Regime";
import { ShareBar } from "../ShareBar";
import { TokenLogo } from "../TokenLogo";
import { WalletMenu } from "./WalletMenu";
import styles from "./Holdings.module.css";

interface HoldingsCheckerProps {
  studySize: number;
  thresholds: RegimeRuleThresholds;
  /** Each study token's place on the Solana axis, 0 to 1. */
  presence: Record<string, number | null>;
  /** Shown until a wallet has been checked. */
  children: React.ReactNode;
}

const EXAMPLE_WALLET = "7YRKyGCHBJYAE2uyAGRDiz5WNq68FPzh2uDvDaYv1cNE";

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

function CheckerBody({ studySize, thresholds, presence, children }: HoldingsCheckerProps) {
  const [address, setAddress] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });
  const latest = useRef(0);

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

  const busy = state.status === "loading";

  return (
    <>
      <form
        className={`container ${styles.form}`}
        onSubmit={(e) => {
          e.preventDefault();
          void run(address);
        }}
      >
        <label htmlFor="wallet-address" className="sr-only">
          Solana wallet address
        </label>
        <input
          id="wallet-address"
          name="address"
          type="text"
          className={styles.input}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Solana wallet address"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby="wallet-hint"
        />
        <button type="submit" className={`button button-primary ${styles.submit}`} disabled={busy}>
          {busy ? "Checking…" : "Check wallet"}
        </button>
        <WalletMenu onAddress={onWalletAddress} />
        <p id="wallet-hint" className={styles.hint}>
          Reads public balances only. You never sign or pay anything.{" "}
          <button
            type="button"
            className={styles.example}
            disabled={busy}
            onClick={() => {
              setAddress(EXAMPLE_WALLET);
              void run(EXAMPLE_WALLET);
            }}
          >
            Try an example wallet
          </button>
        </p>
      </form>

      <div aria-live="polite" aria-busy={busy}>
        {state.status === "idle" && (
          <div className={styles.idle}>
            <div className="container">{children}</div>
          </div>
        )}
        {state.status === "loading" && (
          <p className={`container ${styles.message}`}>
            Reading <code>{formatAddress(state.address, 6, 6)}</code> from Solana mainnet…
          </p>
        )}
        {state.status === "error" && (
          <p className={`container ${styles.message} ${styles.error}`} role="alert">
            {state.message}
          </p>
        )}
        {state.status === "done" && (
          <Results data={state.data} thresholds={thresholds} studySize={studySize} presence={presence} />
        )}
      </div>
    </>
  );
}

const STRIP_CELL = 0.062;

function Results({
  data,
  studySize,
  thresholds,
  presence,
}: {
  data: HoldingsResponse;
  studySize: number;
  thresholds: RegimeRuleThresholds;
  presence: Record<string, number | null>;
}) {
  if (data.matched === 0) {
    return (
      <section className={`container ${styles.results}`}>
        <h2>
          {data.holdingCount === 0
            ? "This wallet holds no tokens"
            : `None of its ${data.holdingCount} ${plural(data.holdingCount, "token is", "tokens are")} in the study`}
        </h2>
        <p className={styles.lead}>
          The study covers {formatExactInt(studySize)} tokens that exist on Solana and at least one
          other chain. <Link href="/">See all of them</Link>, or try another address.
        </p>
      </section>
    );
  }

  const ghosts = data.holdings.filter((h) => h.regime === "ghost-bridge");
  const pricedGhosts = ghosts.filter((h) => h.valueUsd !== null);
  const ghostValue = pricedGhosts.reduce((total, h) => total + (h.valueUsd ?? 0), 0);

  const placed = data.holdings.flatMap((h) => {
    const p = presence[h.id];
    return p === null || p === undefined || h.regime === "solana-native" ? [] : [{ id: h.id, symbol: h.symbol, presence: p, weight: h.valueUsd ?? 0 }];
  });
  const { positions, lanes } = pileTokens(placed, STRIP_CELL, [
    thresholds.ghostMaxShare,
    thresholds.movedInMinShare,
  ]);
  const laneOf = new Map(positions.map((p) => [p.id, p.lane]));

  return (
    <section aria-labelledby="results-heading" className={styles.results}>
      <div className="container">
        <h2 id="results-heading" className="num">
          {ghosts.length === 0
            ? "No ghost bridges in this wallet"
            : `${ghosts.length} ghost ${plural(ghosts.length, "bridge", "bridges")}${
                pricedGhosts.length > 0 ? `, worth ${formatValue(ghostValue)}` : ""
              }`}
        </h2>
        <p className={`${styles.lead} num`}>
          {data.matched} of the {data.holdingCount} {plural(data.holdingCount, "token", "tokens")} in{" "}
          <code>{formatAddress(data.address, 6, 6)}</code> {plural(data.matched, "is", "are")} in the
          study. {regimeSentence(data)}
        </p>
      </div>

      {placed.length > 0 && (
        <div className={styles.strip}>
          <PresenceStrip
            thresholds={thresholds}
            tokens={placed.map((t) => ({ ...t, lane: laneOf.get(t.id) ?? 0 }))}
            peers={[]}
            lanes={Math.max(1, lanes)}
          />
        </div>
      )}

      <div className="container">
        <table className={`${styles.table} num`}>
          <caption className="sr-only">Tokens in this wallet that are in the study</caption>
          <thead>
            <tr>
              <th scope="col">Token</th>
              <th scope="col">Verdict</th>
              <th scope="col">Liquidity share</th>
              <th scope="col">Balance</th>
              <th scope="col">Value</th>
            </tr>
          </thead>
          <tbody>
            {data.holdings.map((h) => (
              <tr key={h.id}>
                <th scope="row">
                  <Link href={`/token/${h.id}`} className={styles.token}>
                    <TokenLogo id={h.id} symbol={h.symbol} size={36} />
                    <span>
                      <strong>{h.symbol}</strong>
                      <small>{h.name}</small>
                    </span>
                  </Link>
                </th>
                <td>
                  <RegimeLabel regime={h.regime} />
                  <small>{h.bridge}</small>
                </td>
                <td className={styles.share}>
                  {formatShare(h.solLiquidityShare)}
                  <ShareBar share={h.solLiquidityShare} />
                </td>
                <td>{formatAmount(h.amount)}</td>
                <td>{h.valueUsd === null ? "No price" : formatValue(h.valueUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={styles.foot}>
          <p className="num">
            Balances read {formatUtcDateTime(data.checkedAt)}
            {data.slot !== null && `, slot ${data.slot.toLocaleString("en-US")}`}. Verdicts and prices
            are from {formatUtcDateTime(data.snapshotGeneratedAt)}, not live quotes.
          </p>
          <Attribution kind="both" />
        </div>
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
