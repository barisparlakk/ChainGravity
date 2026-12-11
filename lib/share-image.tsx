import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { Regime } from "./types";
import { formatRegime } from "./format";
import { presenceX } from "./presence";

export const SHARE_SIZE = { width: 1200, height: 630 };
export const SHARE_MARGIN = 64;

export async function shareFonts() {
  return Promise.all(
    ([500, 600, 700] as const).map(async (weight) => ({
      name: "Archivo",
      data: await fs.readFile(path.join(process.cwd(), "public", "og", `Archivo-${weight}.ttf`)),
      weight,
      style: "normal" as const,
    }))
  );
}

/** Satori cannot read WebP, so logos are converted on the way in. Ghosts lose their colour. */
export async function shareLogo(id: string, ghost = false): Promise<string | null> {
  try {
    const file = await fs.readFile(path.join(process.cwd(), "public", "logos", `${id}.webp`));
    let image = sharp(file);
    if (ghost) image = image.flatten({ background: "#ffffff" }).grayscale();
    return `data:image/png;base64,${(await image.png().toBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

export function ShareBrand() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30, fontWeight: 700, letterSpacing: "-0.025em" }}>
      <svg width="32" height="32" viewBox="0 0 26 26">
        <rect x="0" y="16" width="7" height="10" fill="#c6ccd3" />
        <rect x="9.5" y="9" width="7" height="17" fill="#7fd8b6" />
        <rect x="19" y="0" width="7" height="26" fill="#16b981" />
      </svg>
      ChainGravity
    </div>
  );
}

export interface ShareToken {
  id: string;
  logo: string | null;
  symbol: string;
  presence: number;
  regime: Regime;
  x?: number;
  lane?: number;
}

interface ShareFieldProps {
  tokens: ShareToken[];
  ghostMaxShare: number;
  movedInMinShare: number;
  height: number;
  logoSize: number;
  labels: [string, string, string];
}

/** The site's presence axis as a full-bleed band at the bottom of a share card. */
export function ShareField({ tokens, ghostMaxShare, movedInMinShare, height, logoSize, labels }: ShareFieldProps) {
  const plot = SHARE_SIZE.width - 2 * SHARE_MARGIN;
  const ghostX = SHARE_MARGIN + presenceX(ghostMaxShare) * plot;
  const homeX = SHARE_MARGIN + presenceX(movedInMinShare) * plot;
  const zones = [
    { left: 0, width: ghostX, fill: "#e9ecf0", pad: SHARE_MARGIN },
    { left: ghostX, width: homeX - ghostX, fill: "#bdebd7", pad: 20 },
    { left: homeX, width: SHARE_SIZE.width - homeX, fill: "#16b981", pad: 20 },
  ];
  return (
    <div style={{ display: "flex", position: "absolute", left: 0, bottom: 0, width: SHARE_SIZE.width, height }}>
      {zones.map((z, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            position: "absolute",
            left: z.left,
            top: 0,
            width: z.width,
            height,
            background: z.fill,
            padding: `20px 0 0 ${z.pad}px`,
            fontSize: 26,
            fontWeight: 600,
          }}
        >
          {labels[i]}
        </div>
      ))}
      {tokens.map((t) => {
        const zone = t.presence < ghostMaxShare ? 0 : t.presence < movedInMinShare ? 1 : 2;
        const from = zone === 0 ? SHARE_MARGIN : zones[zone].left;
        const to = zone === 2 ? SHARE_SIZE.width - SHARE_MARGIN : zones[zone].left + zones[zone].width;
        const centre = SHARE_MARGIN + (t.x ?? presenceX(t.presence)) * plot;
        const left = Math.min(Math.max(centre, from + logoSize / 2 + 1), to - logoSize / 2 - 1) - logoSize / 2;
        return t.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={t.id}
            src={t.logo}
            alt=""
            width={logoSize}
            height={logoSize}
            style={{
              position: "absolute",
              left,
              bottom: 18 + (t.lane ?? 0) * (logoSize + 5),
              borderRadius: logoSize,
              border: `${logoSize > 60 ? 5 : 2}px solid #ffffff`,
              background: "#ffffff",
            }}
          />
        ) : null;
      })}
    </div>
  );
}

export const ZONE_LABELS: [string, string, string] = [
  formatRegime("ghost-bridge"),
  formatRegime("outpost"),
  formatRegime("moved-in"),
];
