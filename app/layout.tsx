import type { Metadata } from "next";
import { Bricolage_Grotesque, IBM_Plex_Sans } from "next/font/google";
import { isUsingFixture } from "@/lib/data";
import { getSiteUrl } from "@/lib/format";
import { SiteShell } from "@/components/SiteShell";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["opsz", "wdth"],
  variable: "--font-display",
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "ChainGravity: where multi-chain tokens actually live on Solana",
    template: "%s | ChainGravity",
  },
  description:
    "Measuring whether multi-chain tokens on Solana carry real DEX liquidity, volume, and holders, or sit as ghost bridges.",
  openGraph: {
    siteName: "ChainGravity",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let fixture = false;
  try {
    fixture = await isUsingFixture();
  } catch {
    fixture = false;
  }

  return (
    <html lang="en" className={`${bricolage.variable} ${ibmPlexSans.variable}`}>
      <body>
        <SiteShell showFixtureBanner={fixture}>{children}</SiteShell>
      </body>
    </html>
  );
}
