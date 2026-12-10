"use client";

import { useEffect, useId, useRef, useState } from "react";
import { WalletReadyState } from "@solana/wallet-adapter-base";
import { useWallet } from "@solana/wallet-adapter-react";
import styles from "./Holdings.module.css";

interface WalletMenuProps {
  /** Called with the wallet's public key. Nothing else is read from the wallet. */
  onAddress: (address: string) => void;
}

/**
 * Read-only wallet picker. It lists the Solana wallets the browser exposes through the
 * Wallet Standard, asks the chosen one for its public key, then disconnects again.
 * No transaction is built and nothing is ever signed.
 */
export function WalletMenu({ onAddress }: WalletMenuProps) {
  const {
    wallets,
    wallet,
    select,
    connect,
    disconnect,
    publicKey,
    connecting,
  } = useWallet();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const started = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  // Wallets announce themselves after hydration, so the empty message waits for mount.
  useEffect(() => setMounted(true), []);

  const installed = wallets.filter(
    (w) => w.readyState === WalletReadyState.Installed,
  );

  useEffect(() => {
    if (!target || wallet?.adapter.name !== target) return;
    if (publicKey) {
      onAddress(publicKey.toBase58());
      setTarget(null);
      started.current = false;
      void disconnect().catch(() => undefined);
      return;
    }
    if (connecting || started.current) return;
    started.current = true;
    connect().catch(() => {
      started.current = false;
      setTarget(null);
      setProblem(
        "The wallet did not share its address. Approve the request in your wallet, or paste an address instead.",
      );
    });
  }, [target, wallet, publicKey, connecting, connect, disconnect, onAddress]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node))
        setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function pick(name: (typeof installed)[number]["adapter"]["name"]) {
    setProblem(null);
    setOpen(false);
    started.current = false;
    setTarget(name);
    select(name);
  }

  return (
    <div className={styles.walletRoot} ref={root}>
      <button
        type="button"
        ref={toggle}
        className={styles.secondaryButton}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        {target ? "Waiting for wallet" : "Connect wallet"}
      </button>

      {open && (
        <div id={panelId} className={styles.walletPanel}>
          {installed.length > 0 ? (
            <>
              <p className={styles.walletNote}>
                Only your public address is read. Nothing is signed and nothing
                is sent.
              </p>
              <ul className={styles.walletList}>
                {installed.map((w) => (
                  <li key={w.adapter.name}>
                    <button
                      type="button"
                      className={styles.walletOption}
                      onClick={() => pick(w.adapter.name)}
                    >
                      {/* Wallet icons are data URIs supplied by the wallet itself. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={w.adapter.icon} alt="" width={24} height={24} />
                      <span>{w.adapter.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className={styles.walletNote}>
              {mounted
                ? "No Solana wallet found in this browser. Paste an address instead."
                : "Looking for wallets in this browser."}
            </p>
          )}
        </div>
      )}

      <p className={styles.walletProblem} role="status">
        {problem}
      </p>
    </div>
  );
}
