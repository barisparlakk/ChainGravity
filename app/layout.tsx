import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { isUsingFixture } from "@/lib/data";
import { getSiteUrl } from "@/lib/format";
import { SiteShell } from "@/components/SiteShell";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "ChainGravity — Solana Cross-Chain Liquidity & Bridge Observatory",
    template: "%s | ChainGravity",
  },
  description:
    "Track whether multi-chain tokens on Solana carry real DEX liquidity, volume, and holders, or sit as ghost bridges.",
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
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body>
        <SiteShell showFixtureBanner={fixture}>{children}</SiteShell>
      </body>
    </html>
  );
}
