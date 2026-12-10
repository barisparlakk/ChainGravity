import { createHash } from "node:crypto";
import type { TokenReport } from "../types";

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

export function hashReport(
  report: Omit<TokenReport, "reportHash"> & { reportHash?: string },
): string {
  const canonical = canonicalJson({ ...report, reportHash: "" });
  return createHash("sha256").update(canonical).digest("hex");
}
