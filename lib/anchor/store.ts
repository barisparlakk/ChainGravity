import fs from "node:fs/promises";
import path from "node:path";
import { resolveSnapshotSource } from "../data";
import type { TokenReport } from "../types";
import type { AnchorRecord } from "./memo";

export interface AnchorsFile {
  network: "devnet";
  signer: string;
  anchoredAt: string;
  entries: Record<string, AnchorRecord>;
}

export async function getAnchors(): Promise<AnchorsFile | null> {
  try {
    const raw = await fs.readFile(path.join(process.cwd(), "data", "anchors.json"), "utf8");
    return JSON.parse(raw) as AnchorsFile;
  } catch {
    return null;
  }
}

/**
 * The report exactly as stored on disk. `getToken()` upper-cases the symbol for display,
 * which would change the fingerprint, so verification always starts from the raw file.
 */
export async function getRawReport(id: string): Promise<TokenReport | null> {
  if (!/^[a-z0-9][a-z0-9-_]*$/i.test(id)) return null;
  const source = await resolveSnapshotSource();
  try {
    const raw = await fs.readFile(path.join(source.dir, "tokens", `${id}.json`), "utf8");
    return JSON.parse(raw) as TokenReport;
  } catch {
    return null;
  }
}
