import { ImageResponse } from "next/og";
import { getIndex } from "@/lib/data";
import { formatRegimeCount, formatUtcDate } from "@/lib/format";
import { pileTokens, presenceOf } from "@/lib/presence";
import { SHARE_MARGIN, SHARE_SIZE, ShareBrand, ShareField, shareFonts, shareLogo } from "@/lib/share-image";

export const alt = "ChainGravity: how much of each token is really on Solana";
export const size = SHARE_SIZE;
export const contentType = "image/png";

const LOGO = 34;

export default async function OpenGraphImage() {
  const { tokens, headline, thresholds, generatedAt } = await getIndex();
  const n = headline.numbers;

  const studied = tokens.flatMap((t) => {
    const presence = presenceOf(t.metrics);
    if (t.group !== "crypto" || t.regime === "solana-native" || presence === null) return [];
    return [{ id: t.id, symbol: t.symbol, regime: t.regime, presence, weight: t.marketCapUsd ?? 0 }];
  });
  const { positions } = pileTokens(studied, (LOGO + 5) / (SHARE_SIZE.width - 2 * SHARE_MARGIN), [
    thresholds.ghostMaxShare,
    thresholds.movedInMinShare,
  ]);
  const place = new Map(positions.map((p) => [p.id, p]));
  const field = await Promise.all(
    studied.map(async (t) => ({
      ...t,
      logo: await shareLogo(t.id, t.regime === "ghost-bridge"),
      x: place.get(t.id)?.x,
      lane: place.get(t.id)?.lane,
    }))
  );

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
          <div style={{ display: "flex", fontSize: 22, color: "#4a525e", fontWeight: 500 }}>
            Data from CoinGecko, {formatUtcDate(generatedAt)}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: 40,
            fontSize: 60,
            fontWeight: 700,
            lineHeight: 1.04,
            letterSpacing: "-0.035em",
          }}
        >
          <span>{n.studied} crypto tokens expanded to Solana.</span>
          <span>{n.ghostAt2pct} are barely there.</span>
        </div>
        <ShareField
          tokens={field}
          ghostMaxShare={thresholds.ghostMaxShare}
          movedInMinShare={thresholds.movedInMinShare}
          height={346}
          logoSize={LOGO}
          labels={[
            formatRegimeCount("ghost-bridge", n.ghostAt2pct),
            formatRegimeCount("outpost", n.outposts),
            formatRegimeCount("moved-in", n.movedIn),
          ]}
        />
      </div>
    ),
    { ...size, fonts: await shareFonts() }
  );
}
