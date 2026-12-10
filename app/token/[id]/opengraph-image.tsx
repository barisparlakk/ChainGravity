import fs from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getIndex, getToken } from "@/lib/data";
import {
  formatRegime,
  formatShare,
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
            background: "#F2F4F1",
            color: "#152033",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "Bricolage Grotesque",
            fontSize: "48px",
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
          padding: "52px 68px",
          fontFamily: "IBM Plex Sans",
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid #C8CFD6",
            paddingBottom: "20px",
          }}
        >
          <span
            style={{
              fontFamily: "Bricolage Grotesque",
              fontSize: "26px",
              fontWeight: 600,
              letterSpacing: "-0.02em",
            }}
          >
            ChainGravity
          </span>
          <span style={{ fontSize: "22px", color: "#4D5869" }}>
            {report.name} ({report.symbol}), {formatRegime(report.regime)}
          </span>
        </div>

        {/* Verdict + big share figure */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: "40px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <span style={{ fontSize: "28px", color: "#4D5869" }}>
              Did {report.symbol} move to Solana?
            </span>
            <span
              style={{
                fontFamily: "Bricolage Grotesque",
                fontSize: "68px",
                fontWeight: 600,
                lineHeight: 1.03,
                letterSpacing: "-0.025em",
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
              gap: "6px",
            }}
          >
            <span
              style={{
                fontFamily: "Bricolage Grotesque",
                fontSize: "84px",
                fontWeight: 600,
                lineHeight: 1,
                color: "#2F3BD8",
              }}
            >
              {formatShare(share)}
            </span>
            <span style={{ fontSize: "20px", color: "#4D5869" }}>
              Solana DEX liquidity share
            </span>
          </div>
        </div>

        {/* Tug bar */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div
            style={{
              display: "flex",
              width: "100%",
              height: "44px",
              border: "1px solid #8E98A8",
              background: "#DFE4E9",
              overflow: "hidden",
            }}
          >
            {share !== null && solPct > 0 && (
              <div
                style={{
                  width: `${Math.max(solPct, 1)}%`,
                  height: "100%",
                  background: "#2F3BD8",
                }}
              />
            )}
            {otherPct > 0 && (
              <div
                style={{
                  width: `${otherPct}%`,
                  height: "100%",
                  background: "#5D6777",
                }}
              />
            )}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "20px",
              color: "#4D5869",
            }}
          >
            <span style={{ color: "#2F3BD8", fontWeight: 600 }}>
              Solana: {formatShare(share)}
            </span>
            <span>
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
            borderTop: "1px solid #C8CFD6",
            paddingTop: "18px",
            fontSize: "19px",
            color: "#4D5869",
          }}
        >
          <span>Data: GeckoTerminal / CoinGecko API</span>
          <span>Snapshot {formatUtcDate(report.generatedAt)}</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts,
    }
  );
}
