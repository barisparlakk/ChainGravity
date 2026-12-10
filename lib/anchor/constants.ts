/** Solana Memo program (v2), checked on devnet: executable, owned by the BPF loader. */
export const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";

/** Public devnet RPC. Safe to ship to the browser: it needs no key and allows CORS. */
export const DEVNET_RPC_URL = "https://api.devnet.solana.com";

export const MEMO_PREFIX = "chaingravity:v1";

/** Memo text is kept under this many UTF-8 bytes per transaction. */
export const MAX_MEMO_BYTES = 500;

export function explorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
}

/** Genesis hash of Solana devnet. The anchoring script refuses to send to any RPC that reports another one. */
export const DEVNET_GENESIS_HASH = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
