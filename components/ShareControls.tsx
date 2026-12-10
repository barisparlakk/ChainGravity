"use client";

import { useState } from "react";
import type { Regime } from "@/lib/types";
import { formatRegime, formatShare } from "@/lib/format";
import styles from "./ShareControls.module.css";

interface ShareControlsProps {
  tokenId: string;
  symbol: string;
  regime: Regime;
  solLiquidityShare: number | null;
  solVolumeShare24h: number | null;
  siteUrl: string;
}

export function ShareControls({
  tokenId,
  symbol,
  regime,
  solLiquidityShare,
  solVolumeShare24h,
  siteUrl,
}: ShareControlsProps) {
  const [copied, setCopied] = useState(false);

  const pageUrl = `${siteUrl}/token/${tokenId}`;
  const lead =
    regime === "solana-native"
      ? `${symbol} started on Solana.`
      : `${symbol} on Solana: ${formatRegime(regime).toLowerCase()}.`;

  let tweetText: string;
  if (solLiquidityShare !== null && solVolumeShare24h !== null) {
    tweetText = `${lead} Solana holds ${formatShare(
      solLiquidityShare
    )} of its DEX liquidity and ${formatShare(
      solVolumeShare24h
    )} of its 24h trading. #ChainGravity`;
  } else if (solLiquidityShare !== null) {
    tweetText = `${lead} Solana holds ${formatShare(
      solLiquidityShare
    )} of its DEX liquidity. #ChainGravity`;
  } else {
    tweetText = `${symbol} on Solana: not enough DEX liquidity data to measure its Solana share yet. #ChainGravity`;
  }

  const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    tweetText
  )}&url=${encodeURIComponent(pageUrl)}`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(pageUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      const input = document.createElement("input");
      input.value = pageUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  }

  return (
    <div className={styles.row}>
      <button
        type="button"
        onClick={handleCopy}
        className={`${styles.actionBtn} ${copied ? styles.copiedBtn : ""}`}
      >
        {copied ? (
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className={styles.icon}
          >
            <path
              d="M3.2 8.4L6.4 11.6L12.8 4.8"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className={styles.icon}
          >
            <path
              d="M6.5 9.5L9.5 6.5M5.5 11.5L4.4 12.6C3.3 13.7 1.5 13.7 0.4 12.6C-0.7 11.5 -0.7 9.7 0.4 8.6L1.5 7.5M10.5 4.5L11.6 3.4C12.7 2.3 14.5 2.3 15.6 3.4C16.7 4.5 16.7 6.3 15.6 7.4L14.5 8.5"
              transform="scale(0.84) translate(1.6, 1.6)"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        )}
        <span>{copied ? "Copied" : "Copy link"}</span>
      </button>

      <a
        href={intentUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.actionBtn}
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
          className={styles.icon}
        >
          <path d="M9.52 6.77L15.48 0h-1.41L8.9 5.88 4.77 0H0l6.25 8.9L0 16h1.41l5.46-6.21L11.23 16H16L9.52 6.77zm-1.94 2.2l-.63-.88L1.92 1.04h2.17l4.06 5.69.63.88 5.27 7.39h-2.17L7.58 8.97z" />
        </svg>
        <span>Share on X</span>
      </a>

      <span className="sr-only" role="status" aria-live="polite">
        {copied ? "Link copied to clipboard" : ""}
      </span>
    </div>
  );
}
