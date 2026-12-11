import { ImageResponse } from "next/og";
import { getIndex, getToken } from "@/lib/data";
import { formatShare, formatUtcDate, formatVerdict } from "@/lib/format";
import { presenceOf } from "@/lib/presence";
import { SHARE_MARGIN, SHARE_SIZE, ShareBrand, ShareField, ZONE_LABELS, shareFonts, shareLogo } from "@/lib/share-image";

export const alt = "ChainGravity token report";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export async function generateStaticParams() {
  const index = await getIndex();
  return index.tokens.map((t) => ({ id: t.id }));
}

export default async function TokenOpenGraphImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [report, { thresholds }, logo, fonts] = await Promise.all([
    getToken(id),
    getIndex(),
    shareLogo(id),
    shareFonts(),
  ]);
  const presence = report ? presenceOf(report.metrics) : null;

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          padding: `44px ${SHARE_MARGIN}px`,
          background: "#ffffff",
          color: "#12161b",
          fontFamily: "Archivo",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <ShareBrand />
          {report && (
            <div style={{ display: "flex", fontSize: 22, color: "#4a525e", fontWeight: 500 }}>
              Data from CoinGecko, {formatUtcDate(report.generatedAt)}
            </div>
          )}
        </div>
        {report && (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 42 }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontSize: 68,
                fontWeight: 700,
                lineHeight: 1.04,
                letterSpacing: "-0.035em",
              }}
            >
              <span>Did {report.symbol} move to Solana?</span>
              <span>{formatVerdict(report.regime)}</span>
            </div>
            <div style={{ display: "flex", marginTop: 22, fontSize: 30, fontWeight: 500, color: "#4a525e" }}>
              {report.metrics.solLiquidityShare === null
                ? "Its Solana liquidity could not be measured."
                : `Solana holds ${formatShare(report.metrics.solLiquidityShare)} of its DEX liquidity and ${formatShare(report.metrics.solVolumeShare24h)} of its trading.`}
            </div>
          </div>
        )}
        {report?.regime === "solana-native" && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 28,
              position: "absolute",
              left: 0,
              bottom: 0,
              width: SHARE_SIZE.width,
              height: 212,
              paddingLeft: SHARE_MARGIN,
              background: "#16b981",
              fontSize: 34,
              fontWeight: 600,
            }}
          >
            {logo && (
               
              <img
                src={logo}
                alt=""
                width={126}
                height={126}
                style={{ borderRadius: 126, border: "5px solid #ffffff", background: "#ffffff" }}
              />
            )}
            {report.name} started on Solana
          </div>
        )}
        {report && report.regime !== "solana-native" && presence !== null && (
          <ShareField
            tokens={[{ id, logo, symbol: report.symbol, presence, regime: report.regime }]}
            ghostMaxShare={thresholds.ghostMaxShare}
            movedInMinShare={thresholds.movedInMinShare}
            height={212}
            logoSize={116}
            labels={ZONE_LABELS}
          />
        )}
      </div>
    ),
    { ...size, fonts }
  );
}
