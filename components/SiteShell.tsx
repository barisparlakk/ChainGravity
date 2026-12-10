"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { RegimeSprite } from "./RegimeMark";
import styles from "./SiteShell.module.css";

interface SiteShellProps {
  showFixtureBanner: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/", label: "Overview", match: (p: string) => p === "/" || p.startsWith("/token") },
  { href: "/holdings", label: "Your Wallet", match: (p: string) => p.startsWith("/holdings") },
  { href: "/methods", label: "Methodology", match: (p: string) => p.startsWith("/methods") },
] as const;

export function SiteShell({ showFixtureBanner, children }: SiteShellProps) {
  const pathname = usePathname() ?? "/";

  return (
    <div className={styles.shell}>
      <RegimeSprite />
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      {showFixtureBanner && (
        <div role="status" className={styles.fixtureBanner}>
          <div className="container">
            Showing fixture data, not a live snapshot. Run the snapshot pipeline to load real
            measurements.
          </div>
        </div>
      )}

      <header className={styles.header}>
        <div className={`container ${styles.headerInner}`}>
          <div className={styles.brandGroup}>
            <Link href="/" className={styles.brand}>
              <span className={styles.brandMark} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <rect x="2" y="4" width="5" height="12" rx="1.5" fill="#60a5fa" opacity="0.9" />
                  <path
                    d="M7.5 10H12.5"
                    stroke="#98a2b3"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <rect x="13" y="2.5" width="5" height="15" rx="1.5" fill="#14f195" />
                  <circle cx="10" cy="10" r="1.75" fill="#0b0d11" stroke="#60a5fa" strokeWidth="1.25" />
                </svg>
              </span>
              <span className={styles.brandName}>ChainGravity</span>
            </Link>

            <span className={styles.networkPill} aria-label="Tracked network: Solana">
              <span className={styles.networkDot} aria-hidden="true" />
              <span>Solana</span>
            </span>
          </div>

          <nav aria-label="Primary" className={styles.nav}>
            {NAV_ITEMS.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`${styles.navLink} ${active ? styles.navLinkActive : ""}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main id="main-content" className={styles.main}>
        {children}
      </main>

      <footer className={styles.footer}>
        <div className={`container ${styles.footerInner}`}>
          <p className={styles.footerNote}>
            ChainGravity is an independent Solana cross-chain liquidity and holder observatory.
            Regime classifications are ChainGravity&apos;s own definitions, not CoinGecko fields.
          </p>
          <div className={styles.footerLinks}>
            <Link href="/">Overview</Link>
            <Link href="/holdings">Your Wallet</Link>
            <Link href="/methods">Methodology</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
