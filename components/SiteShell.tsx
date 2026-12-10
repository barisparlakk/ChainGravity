import Link from "next/link";
import { RegimeSprite } from "./RegimeMark";
import styles from "./SiteShell.module.css";

interface SiteShellProps {
  showFixtureBanner: boolean;
  children: React.ReactNode;
}

export function SiteShell({ showFixtureBanner, children }: SiteShellProps) {
  return (
    <div className={styles.shell}>
      <RegimeSprite />
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      {showFixtureBanner && (
        <div role="status" className={styles.fixtureBanner}>
          <div className="container">
            Showing fixture data, not a real snapshot. Run the snapshot pipeline
            to replace this with live measurements.
          </div>
        </div>
      )}

      <header className={styles.header}>
        <div className={`container ${styles.headerInner}`}>
          <Link href="/" className={styles.brand}>
            <span className={styles.brandMark} aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <line
                  x1="10"
                  y1="2"
                  x2="10"
                  y2="18"
                  stroke="currentColor"
                  strokeWidth="1.25"
                  opacity="0.45"
                />
                <circle
                  cx="5.5"
                  cy="10"
                  r="3.25"
                  stroke="var(--solana)"
                  strokeWidth="1.5"
                  strokeDasharray="2 1.8"
                />
                <circle cx="15" cy="10" r="3.5" fill="var(--solana)" />
              </svg>
            </span>
            <span className={styles.brandName}>ChainGravity</span>
          </Link>

          <nav aria-label="Primary" className={styles.nav}>
            <Link href="/" className={styles.navLink}>
              Findings
            </Link>
            <Link href="/holdings" className={styles.navLink}>
              Your tokens
            </Link>
            <Link href="/methods" className={styles.navLink}>
              Methods
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" className={styles.main}>
        {children}
      </main>

      <footer className={styles.footer}>
        <div className={`container ${styles.footerInner}`}>
          <p className={styles.footerNote}>
            ChainGravity is an independent cross-chain liquidity and holder
            observatory. Regime classifications are ChainGravity&apos;s own
            definitions.
          </p>
          <div className={styles.footerLinks}>
            <Link href="/">Findings</Link>
            <Link href="/methods">Methods</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
