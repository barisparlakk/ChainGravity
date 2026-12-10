import Link from "next/link";

export default function NotFound() {
  return (
    <div
      className="container"
      style={{ paddingBlock: "4rem", display: "flex", flexDirection: "column", gap: "1rem" }}
    >
      <h1>Report not found</h1>
      <p style={{ color: "var(--muted)" }}>
        This token is not in the current ChainGravity snapshot, or its address
        could not be matched. Return to the leaderboard to browse all tracked
        tokens.
      </p>
      <div>
        <Link href="/">Return to findings</Link>
      </div>
    </div>
  );
}
