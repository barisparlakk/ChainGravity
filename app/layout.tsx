import type { Metadata } from "next";
import localFont from "next/font/local";
import { isUsingFixture } from "@/lib/data";
import { getSiteUrl } from "@/lib/format";
import { SiteShell } from "@/components/SiteShell";
import "./globals.css";

const archivo = localFont({
  src: "./fonts/Archivo-latin.woff2",
  weight: "100 900",
  variable: "--font-archivo",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "ChainGravity: which tokens really moved to Solana?",
    template: "%s | ChainGravity",
  },
  description:
    "When a token expands to Solana, do its liquidity, trading and holders follow? ChainGravity measures it, token by token.",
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
    <html lang="en" className={archivo.variable}>
      <body>
        <SiteShell showFixtureBanner={fixture}>{children}</SiteShell>
      </body>
    </html>
  );
}
