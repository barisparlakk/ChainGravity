"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "./Brand";
import { TokenSearch } from "./TokenSearch";
import styles from "./SiteShell.module.css";

interface SiteShellProps {
  showFixtureBanner: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/", label: "Tokens", match: (p: string) => p === "/" || p.startsWith("/token") },
  { href: "/holdings", label: "Check a wallet", match: (p: string) => p.startsWith("/holdings") },
  { href: "/methods", label: "How it works", match: (p: string) => p.startsWith("/methods") },
] as const;

export function SiteShell({ showFixtureBanner, children }: SiteShellProps) {
  const pathname = usePathname() ?? "/";

  return (
    <div className={styles.shell}>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      {showFixtureBanner && (
        <div role="status" className={styles.fixture}>
          <div className="container">
            This is made-up sample data, not a live snapshot. Run the snapshot pipeline to load real
            measurements.
          </div>
        </div>
      )}

      <header className={styles.header}>
        <div className={`container ${styles.bar}`}>
          <Link href="/" className={styles.brand}>
            <BrandMark />
            ChainGravity
          </Link>
          <div className={styles.search}>
            <TokenSearch />
          </div>
          <nav aria-label="Main" className={styles.nav}>
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.match(pathname) ? "page" : undefined}
                className={styles.navLink}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main id="main-content" className={styles.main}>
        {children}
      </main>

      <footer className={styles.footer}>
        <div className={`container ${styles.footerInner}`}>
          <p>
            ChainGravity is an independent study. The labels ghost bridge, outpost and moved in are
            its own definitions, not CoinGecko fields.
          </p>
          <a href="https://github.com/barisparlakk/ChainGravity" target="_blank" rel="noopener noreferrer">
            Source code
          </a>
        </div>
      </footer>
    </div>
  );
}
