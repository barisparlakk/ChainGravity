"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { SearchEntry } from "@/app/search.json/route";
import type { Regime } from "@/lib/types";
import { RegimeLabel } from "./Regime";
import { TokenLogo } from "./TokenLogo";
import styles from "./TokenSearch.module.css";

const LIMIT = 7;

function rank(entry: SearchEntry, query: string): number {
  const symbol = entry.symbol.toLowerCase();
  const name = entry.name.toLowerCase();
  if (symbol === query) return 0;
  if (symbol.startsWith(query)) return 1;
  if (name.startsWith(query)) return 2;
  if (symbol.includes(query) || name.includes(query)) return 3;
  return 9;
}

export function TokenSearch() {
  const router = useRouter();
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const requested = useRef(false);
  const [entries, setEntries] = useState<SearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  async function load() {
    if (requested.current) return;
    requested.current = true;
    try {
      const res = await fetch("/search.json");
      if (!res.ok) throw new Error(String(res.status));
      setEntries((await res.json()) as SearchEntry[]);
      setFailed(false);
    } catch {
      requested.current = false;
      setFailed(true);
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [contenteditable]");
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    function onPointer(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  const q = query.trim().toLowerCase();
  const results = (entries ?? [])
    .map((entry) => ({ entry, score: q ? rank(entry, q) : 5 }))
    .filter((r) => r.score < 9)
    .sort((a, b) => a.score - b.score)
    .slice(0, LIMIT)
    .map((r) => r.entry);

  function go(entry: SearchEntry | undefined) {
    if (!entry) return;
    setOpen(false);
    setQuery("");
    input.current?.blur();
    router.push(`/token/${entry.id}`);
  }

  const showList = open && (entries !== null || failed);

  return (
    <div className={styles.root} ref={root} role="search">
      <svg className={styles.icon} width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <circle cx="7.75" cy="7.75" r="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="m11.6 11.6 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label="Find a token"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
        placeholder="Find a token"
        autoComplete="off"
        spellCheck={false}
        className={styles.input}
        value={query}
        onFocus={() => {
          setOpen(true);
          void load();
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
          void load();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActive((i) => Math.min(i + 1, Math.max(0, results.length - 1)));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            go(results[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
            input.current?.blur();
          } else if (e.key === "Tab") {
            setOpen(false);
          }
        }}
      />
      {showList && (
        <div className={styles.panel}>
          <ul id={listId} role="listbox" aria-label="Tokens">
            {results.map((entry, i) => (
              <li
                key={entry.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={styles.option}
                onPointerMove={() => setActive(i)}
                onClick={() => go(entry)}
              >
                <TokenLogo id={entry.id} symbol={entry.symbol} size={28} />
                <span className={styles.name}>
                  <strong>{entry.symbol}</strong> {entry.name}
                </span>
                <span className={styles.regime}>
                  <RegimeLabel regime={entry.regime as Regime} />
                </span>
              </li>
            ))}
          </ul>
          {failed && (
            <p className={styles.note}>The token list did not load. Click the box to try again.</p>
          )}
          {!failed && results.length === 0 && (
            <p className={styles.note}>
              No token in the study matches “{query.trim()}”. The study covers tokens that exist on
              Solana and at least one other chain.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
