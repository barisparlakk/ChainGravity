import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getIndex } from "@/lib/data";
import {
  formatThresholdPct,
  formatUtcDate,
  getSiteUrl,
} from "@/lib/format";

export const alt = "ChainGravity: Solana cross-chain liquidity findings";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

async function loadFonts() {
  const dir = path.join(process.cwd(), "public", "og");
  const [interReg, interSemi, interBold, monoMed] = await Promise.all([
    fs.readFile(path.join(dir, "Inter-Regular.ttf")),
    fs.readFile(path.join(dir, "Inter-SemiBold.ttf")),
    fs.readFile(path.join(dir, "Inter-Bold.ttf")),
    fs.readFile(path.join(dir, "JetBrainsMono-Medium.ttf")),
  ]);
  return [
    {
      name: "Inter",
      data: interReg,
      weight: 400 as const,
      style: "normal" as const,
    },
    {
      name: "Inter",
      data: interSemi,
      weight: 600 as const,
      style: "normal" as const,
    },
    {
      name: "Inter",
      data: interBold,
      weight: 700 as const,
      style: "normal" as const,
    },
    {
      name: "JetBrains Mono",
      data: monoMed,
      weight: 500 as const,
      style: "normal" as const,
    },
  ];
}

function getSiteHost(): string | null {
  try {
    const parsed = new URL(getSiteUrl());
    const hostname = parsed.hostname.toLowerCase();
    if (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1"
    ) {
      return null;
    }
    return parsed.host;
  } catch {
    return null;
  }
}

export default async function SiteOpenGraphImage() {
  const [index, fonts] = await Promise.all([getIndex(), loadFonts()]);

  const nums = index.headline.numbers;
  const studied = nums.studied;
  const g1 = nums.ghostAt1pct;
  const g2 = nums.ghostAt2pct;
  const g5 = nums.ghostAt5pct;
  const movedIn = nums.movedIn ?? index.counts["moved-in"];
  const outposts = nums.outposts ?? index.counts.outpost;
  const medianPct = nums.medianSolLiquiditySharePct;
  const ghostCutoffLabel = formatThresholdPct(index.thresholds.ghostMaxShare);
  const siteHost = getSiteHost();

  const hasCoreStats =
    typeof studied === "number" &&
    studied > 0 &&
    typeof g2 === "number";

  const headline = hasCoreStats
    ? `${g2} of ${studied} tokens that expanded to Solana are ghost bridges`
    : index.headline.text.replace(/\.$/, "");

  const subhead = `Solana holds under ${ghostCutoffLabel} of their DEX liquidity and 24h volume.`;

  const ghostCount = typeof g2 === "number" ? g2 : index.counts["ghost-bridge"];
  const barTotal = Math.max(1, ghostCount + outposts + movedIn);
  const ghostPct = (ghostCount / barTotal) * 100;
  const outpostPct = (outposts / barTotal) * 100;
  const movedInPct = Math.max(0, 100 - ghostPct - outpostPct);

  const sensitivityText =
    typeof g1 === "number" && typeof g2 === "number" && typeof g5 === "number"
      ? `1%: ${g1} · 2%: ${g2} · 5%: ${g5}`
      : `${index.tokens.length} tracked`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#0B0D11",
          color: "#F3F5F8",
          display: "flex",
          padding: "28px",
          fontFamily: "Inter",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            background: "#12151C",
            border: "1px solid #222736",
            borderRadius: "16px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "38px 46px",
          }}
        >
          {/* Top bar */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: "1px solid #222736",
              paddingBottom: "20px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <svg width="26" height="26" viewBox="0 0 20 20" fill="none">
                <rect
                  x="2"
                  y="4"
                  width="5"
                  height="12"
                  rx="1.5"
                  fill="#60a5fa"
                  opacity="0.9"
                />
                <path
                  d="M7.5 10H12.5"
                  stroke="#98a2b3"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <rect
                  x="13"
                  y="2.5"
                  width="5"
                  height="15"
                  rx="1.5"
                  fill="#14f195"
                />
                <circle
                  cx="10"
                  cy="10"
                  r="1.75"
                  fill="#0b0d11"
                  stroke="#60a5fa"
                  strokeWidth="1.25"
                />
              </svg>
              <span
                style={{
                  fontSize: "24px",
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                  color: "#F3F5F8",
                }}
              >
                ChainGravity
              </span>
            </div>

            {siteHost && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "6px 14px",
                  borderRadius: "999px",
                  background: "#181C26",
                  border: "1px solid #32394F",
                  fontSize: "15px",
                  fontWeight: 500,
                  fontFamily: "JetBrains Mono",
                  color: "#98A2B3",
                }}
              >
                {siteHost}
              </div>
            )}
          </div>

          {/* Center headline + KPI tiles + regime bar */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "22px",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "10px",
                maxWidth: "980px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: "44px",
                  fontWeight: 700,
                  lineHeight: 1.12,
                  letterSpacing: "-0.028em",
                  color: "#F3F5F8",
                }}
              >
                {headline}
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: "20px",
                  fontWeight: 400,
                  lineHeight: 1.35,
                  color: "#98A2B3",
                }}
              >
                {subhead}
              </div>
            </div>

            {/* 3 Dark KPI Tiles */}
            <div style={{ display: "flex", gap: "16px", width: "100%" }}>
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  background: "#181C26",
                  border: "1px solid #222736",
                  borderRadius: "10px",
                  padding: "16px 20px",
                }}
              >
                <span style={{ fontSize: "15px", color: "#98A2B3" }}>
                  Ghost bridges
                </span>
                <span
                  style={{
                    fontSize: "30px",
                    fontWeight: 500,
                    color: "#F87171",
                    fontFamily: "JetBrains Mono",
                  }}
                >
                  {hasCoreStats ? `${g2} / ${studied}` : `${ghostCount}`}
                </span>
              </div>

              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  background: "#181C26",
                  border: "1px solid #222736",
                  borderRadius: "10px",
                  padding: "16px 20px",
                }}
              >
                <span style={{ fontSize: "15px", color: "#98A2B3" }}>
                  Median Solana share
                </span>
                <span
                  style={{
                    fontSize: "30px",
                    fontWeight: 500,
                    color: "#14F195",
                    fontFamily: "JetBrains Mono",
                  }}
                >
                  {typeof medianPct === "number" ? `${medianPct}%` : "—"}
                </span>
              </div>

              <div
                style={{
                  flex: 1.35,
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  background: "#181C26",
                  border: "1px solid #222736",
                  borderRadius: "10px",
                  padding: "16px 20px",
                }}
              >
                <span style={{ fontSize: "15px", color: "#98A2B3" }}>
                  Cutoff sensitivity
                </span>
                <span
                  style={{
                    fontSize: "24px",
                    fontWeight: 500,
                    color: "#F3F5F8",
                    fontFamily: "JetBrains Mono",
                    marginTop: "4px",
                  }}
                >
                  {sensitivityText}
                </span>
              </div>
            </div>

            {/* Regime Breakdown Bar */}
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div
                style={{
                  display: "flex",
                  width: "100%",
                  height: "18px",
                  borderRadius: "6px",
                  overflow: "hidden",
                  background: "#181C26",
                  border: "1px solid #32394F",
                }}
              >
                {ghostPct > 0 && (
                  <div
                    style={{
                      display: "flex",
                      width: `${ghostPct}%`,
                      height: "100%",
                      background: "#F87171",
                    }}
                  />
                )}
                {outpostPct > 0 && (
                  <div
                    style={{
                      display: "flex",
                      width: `${outpostPct}%`,
                      height: "100%",
                      background: "#FBBF24",
                    }}
                  />
                )}
                {movedInPct > 0 && (
                  <div
                    style={{
                      display: "flex",
                      width: `${movedInPct}%`,
                      height: "100%",
                      background: "#34D399",
                    }}
                  />
                )}
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "24px",
                  fontSize: "15px",
                  color: "#98A2B3",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <div
                    style={{
                      display: "flex",
                      width: "10px",
                      height: "10px",
                      borderRadius: "2px",
                      background: "#F87171",
                    }}
                  />
                  <span>Ghost bridge: {ghostCount}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <div
                    style={{
                      display: "flex",
                      width: "10px",
                      height: "10px",
                      borderRadius: "2px",
                      background: "#FBBF24",
                    }}
                  />
                  <span>Outpost: {outposts}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <div
                    style={{
                      display: "flex",
                      width: "10px",
                      height: "10px",
                      borderRadius: "2px",
                      background: "#34D399",
                    }}
                  />
                  <span>Moved in: {movedIn}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderTop: "1px solid #222736",
              paddingTop: "16px",
              fontSize: "16px",
              color: "#98A2B3",
            }}
          >
            <span>Data: GeckoTerminal / CoinGecko API</span>
            <span style={{ fontFamily: "JetBrains Mono", fontSize: "15px" }}>
              Snapshot {formatUtcDate(index.generatedAt)}
            </span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts,
    }
  );
}
