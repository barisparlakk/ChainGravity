import { MAX_MEMO_BYTES, MEMO_PREFIX } from "./constants";

export interface MemoEntry {
  coinId: string;
  reportHash: string;
  generatedAt: string;
}

const HASH_RE = /^[0-9a-f]{64}$/;

/** `chaingravity:v1:<coinId>:<reportHash>:<generatedAt>` */
export function formatMemoLine(entry: MemoEntry): string {
  if (!entry.coinId || /[:\s]/.test(entry.coinId)) {
    throw new Error(`Invalid coin id for memo: ${JSON.stringify(entry.coinId)}`);
  }
  if (!HASH_RE.test(entry.reportHash)) {
    throw new Error(`Invalid report hash for ${entry.coinId}`);
  }
  if (!entry.generatedAt || /\s/.test(entry.generatedAt)) {
    throw new Error(`Invalid generatedAt for ${entry.coinId}`);
  }
  return `${MEMO_PREFIX}:${entry.coinId}:${entry.reportHash}:${entry.generatedAt}`;
}

/** Returns null for lines that are not a ChainGravity v1 record. */
export function parseMemoLine(line: string): MemoEntry | null {
  const prefix = `${MEMO_PREFIX}:`;
  if (!line.startsWith(prefix)) return null;
  const rest = line.slice(prefix.length);
  // coinId and hash contain no colons; generatedAt (an ISO time) does, so it takes the remainder.
  const first = rest.indexOf(":");
  if (first <= 0) return null;
  const second = rest.indexOf(":", first + 1);
  if (second < 0) return null;
  const coinId = rest.slice(0, first);
  const reportHash = rest.slice(first + 1, second);
  const generatedAt = rest.slice(second + 1);
  if (!HASH_RE.test(reportHash) || !generatedAt) return null;
  return { coinId, reportHash, generatedAt };
}

/** Parses a whole memo (lines separated by "\n"), ignoring anything that is not a v1 record. */
export function parseMemo(text: string): MemoEntry[] {
  const out: MemoEntry[] = [];
  for (const line of text.split("\n")) {
    const parsed = parseMemoLine(line.trim());
    if (parsed) out.push(parsed);
  }
  return out;
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

/**
 * Packs lines, in the given order, into memos joined by "\n". Each memo stays within
 * `maxBytes` UTF-8 bytes. A single line that cannot fit on its own throws.
 */
export function packMemos(lines: string[], maxBytes: number = MAX_MEMO_BYTES): string[][] {
  const groups: string[][] = [];
  let current: string[] = [];
  let currentBytes = 0;
  for (const line of lines) {
    const lineBytes = byteLength(line);
    if (lineBytes > maxBytes) {
      throw new Error(`Memo line is ${lineBytes} bytes, over the ${maxBytes} byte limit: ${line.slice(0, 40)}…`);
    }
    const added = current.length === 0 ? lineBytes : lineBytes + 1;
    if (current.length > 0 && currentBytes + added > maxBytes) {
      groups.push(current);
      current = [];
      currentBytes = 0;
    }
    currentBytes += current.length === 0 ? lineBytes : lineBytes + 1;
    current.push(line);
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

export interface AnchorRecord {
  reportHash: string;
  generatedAt: string;
  signature: string;
  slot: number;
}

/** Reports whose current hash is not already recorded. Order of `reports` is kept. */
export function selectUnanchored(
  reports: MemoEntry[],
  anchored: Record<string, Pick<AnchorRecord, "reportHash">>,
): MemoEntry[] {
  return reports.filter((r) => anchored[r.coinId]?.reportHash !== r.reportHash);
}
