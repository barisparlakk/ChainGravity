import type { Metadata } from "next";
import localFont from "next/font/local";
import { isUsingFixture } from "@/lib/data";
import { getSiteUrl } from "@/lib/format";
import { SiteShell } from "@/components/SiteShell";
import "./globals.css";

const inter = localFont({
  src: "./fonts/Inter-latin.woff2",
  weight: "100 900",
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono-latin.woff2",
  weight: "100 800",
  variable: "--font-mono",
  display: "swap",
  adjustFontFallback: false,
  fallback: ["ui-monospace", "Menlo", "monospace"],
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
