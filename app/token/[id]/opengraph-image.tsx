import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getIndex, getToken } from "@/lib/data";
import type { Regime } from "@/lib/types";
import {
  formatRegime,
  formatShare,
  formatUsd,
  formatUtcDate,
  formatVerdict,
} from "@/lib/format";

export const alt = "ChainGravity token report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export async function generateStaticParams() {
  const index = await getIndex();
  return index.tokens.map((t) => ({ id: t.id }));
}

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

function regimeColors(regime: Regime): {
  text: string;
  bg: string;
  border: string;
} {
  switch (regime) {
    case "ghost-bridge":
      return {
        text: "#F87171",
        bg: "rgba(239, 68, 68, 0.14)",
        border: "rgba(239, 68, 68, 0.38)",
      };
    case "outpost":
      return {
        text: "#FBBF24",
        bg: "rgba(245, 158, 11, 0.14)",
        border: "rgba(245, 158, 11, 0.38)",
      };
    case "moved-in":
      return {
        text: "#34D399",
        bg: "rgba(16, 185, 129, 0.14)",
        border: "rgba(16, 185, 129, 0.38)",
      };
    case "solana-native":
      return {
        text: "#60A5FA",
        bg: "rgba(59, 130, 246, 0.14)",
        border: "rgba(59, 130, 246, 0.38)",
      };
    case "insufficient-data":
      return {
        text: "#98A2B3",
        bg: "#181C26",
        border: "#32394F",
      };
  }
}

export default async function TokenOpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [report, fonts] = await Promise.all([getToken(id), loadFonts()]);

  if (!report) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            background: "#0B0D11",
            color: "#F3F5F8",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "Inter",
            fontSize: "48px",
            fontWeight: 700,
          }}
        >
          ChainGravity
        </div>
      ),
      { ...size, fonts }
    );
  }

  const verdict = formatVerdict(report.regime);
  const share = report.metrics.solLiquidityShare;
  const solPct = share !== null ? Math.min(100, Math.max(0, share * 100)) : 0;
  const otherPct = share !== null ? Math.max(0, 100 - solPct) : 100;
  const badge = regimeColors(report.regime);
  const heroShareColor =
    report.regime === "ghost-bridge"
      ? "#F87171"
      : share !== null
      ? "#14F195"
      : "#98A2B3";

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
              gap: "20px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <svg width="24" height="24" viewBox="0 0 20 20" fill="none">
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
                }}
              >
                ChainGravity
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "14px",
              }}
            >
              <span
                style={{
                  fontSize: "20px",
                  fontWeight: 600,
                  color: "#F3F5F8",
                }}
              >
                {report.name} ({report.symbol})
              </span>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "6px 14px",
                  borderRadius: "999px",
                  background: badge.bg,
                  border: `1px solid ${badge.border}`,
                  color: badge.text,
                  fontSize: "16px",
                  fontWeight: 600,
                }}
              >
                {formatRegime(report.regime)}
              </div>
            </div>
          </div>

          {/* Center: Verdict + Right-aligned share & metrics */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "36px",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "12px",
                maxWidth: "600px",
              }}
            >
              <span style={{ fontSize: "24px", color: "#98A2B3" }}>
                Did {report.symbol} move to Solana?
              </span>
              <span
                style={{
                  fontSize: "62px",
                  fontWeight: 700,
                  lineHeight: 1.04,
                  letterSpacing: "-0.03em",
                  color: "#F3F5F8",
                }}
              >
                {verdict}
              </span>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                gap: "12px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-end",
                  gap: "4px",
                }}
              >
                <span
                  style={{
                    fontSize: "82px",
                    fontWeight: 500,
                    lineHeight: 1,
                    letterSpacing: "-0.03em",
                    color: heroShareColor,
                    fontFamily: "JetBrains Mono",
                  }}
                >
                  {formatShare(share)}
                </span>
                <span style={{ fontSize: "17px", color: "#98A2B3" }}>
                  Solana DEX liquidity share
                </span>
              </div>

              <div style={{ display: "flex", gap: "12px" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "8px 14px",
                    borderRadius: "8px",
                    background: "#181C26",
                    border: "1px solid #222736",
                    fontSize: "15px",
                  }}
                >
                  <span style={{ color: "#98A2B3" }}>Solana liquidity</span>
                  <span
                    style={{
                      color: "#F3F5F8",
                      fontWeight: 500,
                      fontFamily: "JetBrains Mono",
                    }}
                  >
                    {formatUsd(report.solana.liquidityUsd)}
                  </span>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "8px 14px",
                    borderRadius: "8px",
                    background: "#181C26",
                    border: "1px solid #222736",
                    fontSize: "15px",
                  }}
                >
                  <span style={{ color: "#98A2B3" }}>24h volume share</span>
                  <span
                    style={{
                      color: "#F3F5F8",
                      fontWeight: 500,
                      fontFamily: "JetBrains Mono",
                    }}
                  >
                    {formatShare(report.metrics.solVolumeShare24h)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom stacked liquidity bar */}
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div
              style={{
                display: "flex",
                width: "100%",
                height: "36px",
                borderRadius: "8px",
                border: "1px solid #32394F",
                background: "#181C26",
                overflow: "hidden",
              }}
            >
              {share !== null && solPct > 0 && (
                <div
                  style={{
                    display: "flex",
                    width: `${Math.max(solPct, 1)}%`,
                    height: "100%",
                    background: "#14F195",
                  }}
                />
              )}
              {otherPct > 0 && (
                <div
                  style={{
                    display: "flex",
                    width: `${otherPct}%`,
                    height: "100%",
                    background: "#3A4254",
                  }}
                />
              )}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "17px",
                color: "#98A2B3",
              }}
            >
              <span
                style={{
                  color: "#14F195",
                  fontWeight: 500,
                  fontFamily: "JetBrains Mono",
                }}
              >
                Solana: {formatShare(share)}
              </span>
              <span style={{ fontFamily: "JetBrains Mono" }}>
                Other chains:{" "}
                {share !== null ? formatShare(1 - share) : "Unavailable"}
              </span>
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
              Snapshot {formatUtcDate(report.generatedAt)}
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
