"use client";

import { useState } from "react";

interface TokenAvatarProps {
  src: string | null;
  symbol: string;
  size?: number;
}

export function TokenAvatar({ src, symbol, size = 28 }: TokenAvatarProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      // External CoinGecko token logos vary by host; plain <img> avoids domain allowlist issues.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        onError={() => setFailed(true)}
        className="token-avatar"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="token-avatar"
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.34)) }}
    >
      {symbol.slice(0, 3).toUpperCase()}
    </span>
  );
}
