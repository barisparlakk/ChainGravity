"use client";

import { useState } from "react";

interface TokenLogoProps {
  id: string;
  symbol: string;
  size: number;
  className?: string;
}

/** Logos are served from /public/logos, so the page never depends on an outside image host. */
export function TokenLogo({ id, symbol, size, className = "" }: TokenLogoProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        aria-hidden="true"
        className={`token-logo ${className}`}
        style={{
          width: size,
          height: size,
          display: "grid",
          placeItems: "center",
          fontSize: Math.max(9, size * 0.32),
          fontWeight: 650,
        }}
      >
        {symbol.slice(0, 3)}
      </span>
    );
  }

  return (
    // Already resized to 112px WebP; the image optimizer would add nothing.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/logos/${id}.webp`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`token-logo ${className}`}
    />
  );
}
