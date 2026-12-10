import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container" style={{ paddingBlock: "3.5rem" }}>
      <div
        style={{
          maxWidth: "520px",
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-panel)",
          padding: "1.5rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.85rem",
        }}
      >
        <span
          className="mono"
          style={{
            alignSelf: "flex-start",
            padding: "0.18rem 0.5rem",
            borderRadius: "6px",
            border: "1px solid var(--ghost-border)",
            background: "var(--ghost-bg)",
            color: "var(--ghost)",
            fontSize: "var(--text-xs)",
            fontWeight: 600,
          }}
        >
          404 · Not Found
        </span>
        <h1 style={{ fontSize: "1.35rem", fontWeight: 600 }}>Token report not found</h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "var(--text-sm)", lineHeight: 1.5 }}>
          This token is not in the current ChainGravity snapshot, or its Solana address could not
          be matched. Return to the overview screener to inspect all tracked multi-chain tokens.
        </p>
        <div style={{ paddingTop: "0.25rem" }}>
          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              minHeight: "44px",
              padding: "0.5rem 0.95rem",
              borderRadius: "var(--radius-control)",
              background: "var(--surface-2)",
              border: "1px solid var(--border-strong)",
              color: "var(--text)",
              fontSize: "var(--text-sm)",
              fontWeight: 500,
              textDecoration: "none",
            }}
          >
            Back to Overview
          </Link>
        </div>
      </div>
    </div>
  );
}
