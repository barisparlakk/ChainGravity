/**
 * Browser-safe twin of `canonicalJson` / `hashReport` in `lib/pipeline/hash.ts`.
 * That module imports `node:crypto`, so it cannot ship to the browser. This one
 * uses Web Crypto, which exists in browsers and in Node. `canonical.test.ts`
 * proves both produce identical output for every real report in the snapshot.
 */

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value
      .map((item) => (item === undefined ? "null" : canonicalJson(item)))
      .join(",")}]`;
  }

  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const parts: string[] = [];
  for (const key of keys) {
    const v = obj[key];
    if (v === undefined) continue;
    parts.push(`${JSON.stringify(key)}:${canonicalJson(v)}`);
  }
  return `{${parts.join(",")}}`;
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** sha256 of the canonical JSON of the report with `reportHash` set to "". */
export async function hashReportWeb(report: object): Promise<string> {
  return sha256Hex(canonicalJson({ ...report, reportHash: "" }));
}
