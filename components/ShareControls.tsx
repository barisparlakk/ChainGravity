"use client";

import { useState } from "react";
import type { Regime } from "@/lib/types";
import { formatRegime, formatShare } from "@/lib/format";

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
    <div className="actions">
      <button type="button" className="button" onClick={handleCopy}>
        {copied ? "Link copied" : "Copy link"}
      </button>
      <a href={intentUrl} target="_blank" rel="noopener noreferrer" className="button">
        Share on X
      </a>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? "Link copied to clipboard" : ""}
      </span>
    </div>
  );
}
