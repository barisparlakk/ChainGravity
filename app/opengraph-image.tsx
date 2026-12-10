import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getIndex } from "@/lib/data";
import { formatUtcDate } from "@/lib/format";

export const alt = "ChainGravity: Solana cross-chain liquidity findings";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function loadFonts() {
  const dir = path.join(process.cwd(), "public", "og");
  const [display, body, bodySemi] = await Promise.all([
    fs.readFile(path.join(dir, "BricolageGrotesque-SemiBold.ttf")),
    fs.readFile(path.join(dir, "IBMPlexSans-Regular.ttf")),
    fs.readFile(path.join(dir, "IBMPlexSans-SemiBold.ttf")),
  ]);
  return [
    {
      name: "Bricolage Grotesque",
      data: display,
      weight: 600 as const,
      style: "normal" as const,
    },
    {
      name: "IBM Plex Sans",
      data: body,
      weight: 400 as const,
      style: "normal" as const,
    },
    {
      name: "IBM Plex Sans",
      data: bodySemi,
      weight: 600 as const,
      style: "normal" as const,
    },
  ];
}

export default async function SiteOpenGraphImage() {
  const [index, fonts] = await Promise.all([getIndex(), loadFonts()]);

  const g1 = index.headline.numbers.ghostAt1pct;
  const g2 = index.headline.numbers.ghostAt2pct;
  const g5 = index.headline.numbers.ghostAt5pct;
  const sensitivity =
    typeof g1 === "number" && typeof g2 === "number" && typeof g5 === "number"
      ? `Ghost line at 1%: ${g1}   |   at 2%: ${g2}   |   at 5%: ${g5}`
      : `Tracked tokens: ${index.tokens.length}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#F2F4F1",
          color: "#152033",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 68px",
          fontFamily: "IBM Plex Sans",
        }}
      >
        {/* Top brand bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid #C8CFD6",
            paddingBottom: "22px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <svg width="28" height="28" viewBox="0 0 20 20" fill="none">
              <line x1="10" y1="2" x2="10" y2="18" stroke="#152033" strokeWidth="1.2" opacity="0.4" />
              <circle cx="5.5" cy="10" r="3.25" stroke="#2F3BD8" strokeWidth="1.5" strokeDasharray="2 1.8" />
              <circle cx="15" cy="10" r="3.5" fill="#2F3BD8" />
            </svg>
            <span
              style={{
                fontFamily: "Bricolage Grotesque",
                fontSize: "28px",
                fontWeight: 600,
                letterSpacing: "-0.02em",
              }}
            >
              ChainGravity
            </span>
          </div>
          <span style={{ fontSize: "20px", color: "#4D5869" }}>
            Crypto tokens that started on another chain
          </span>
        </div>

        {/* Center headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div
            style={{
              fontFamily: "Bricolage Grotesque",
              fontSize: "54px",
              fontWeight: 600,
              lineHeight: 1.08,
              letterSpacing: "-0.025em",
              maxWidth: "1020px",
            }}
          >
            {index.headline.text}
          </div>

          <div
            style={{
              fontSize: "24px",
              color: "#2F3BD8",
              fontWeight: 600,
            }}
          >
            {sensitivity}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #C8CFD6",
            paddingTop: "20px",
            fontSize: "20px",
            color: "#4D5869",
          }}
        >
          <span>Data: GeckoTerminal / CoinGecko API</span>
          <span>Snapshot {formatUtcDate(index.generatedAt)}</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts,
    }
  );
}
