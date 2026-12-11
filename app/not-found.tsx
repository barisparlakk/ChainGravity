import type { Metadata } from "next";
import Link from "next/link";
import styles from "./not-found.module.css";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className={`container ${styles.page}`}>
      <h1>This page is not here.</h1>
      <p>
        If you were looking for a token, it may not be in the study. The study covers tokens that
        exist on Solana and at least one other chain. Search for it above, or{" "}
        <Link href="/">see every token</Link>.
      </p>
    </div>
  );
}
