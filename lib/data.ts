import fs from "node:fs/promises";
import path from "node:path";
import type { SnapshotIndex, TokenReport } from "./types";

const SNAPSHOT_DIR = path.join(process.cwd(), "data", "snapshot");
const FIXTURE_DIR = path.join(process.cwd(), "lib", "fixtures");

/**
 * Fixture fallback is enabled automatically outside production (`NODE_ENV !== "production"`).
 * To verify a production build before the real snapshot exists, explicitly set
 * `CG_ALLOW_FIXTURE=1` in the build environment. Never default this flag on:
 * production deployments must fail rather than publish fixture data.
 */
function canUseFixture(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  return process.env.CG_ALLOW_FIXTURE === "1";
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export interface SnapshotSourceInfo {
  isFixture: boolean;
  dir: string;
}

export async function resolveSnapshotSource(): Promise<SnapshotSourceInfo> {
  const realIndex = path.join(SNAPSHOT_DIR, "index.json");
  if (await fileExists(realIndex)) {
    return { isFixture: false, dir: SNAPSHOT_DIR };
  }

  if (canUseFixture()) {
    const fixtureIndex = path.join(FIXTURE_DIR, "index.json");
    if (await fileExists(fixtureIndex)) {
      return { isFixture: true, dir: FIXTURE_DIR };
    }
    throw new Error(
      `Snapshot missing at ${realIndex} and fixture missing at ${fixtureIndex}.`
    );
  }

  throw new Error(
    `Snapshot not found at ${realIndex}. Production builds refuse to fall back to fixture data. ` +
      `Run the snapshot pipeline to generate data/snapshot/index.json (or set CG_ALLOW_FIXTURE=1 for local build verification only).`
  );
}

export async function isUsingFixture(): Promise<boolean> {
  const source = await resolveSnapshotSource();
  return source.isFixture;
}

/** Symbols are stored as CoinGecko lists them (mostly lowercase); the site shows them uppercase. */
function upperSymbol<T extends { symbol: string }>(item: T): T {
  return { ...item, symbol: item.symbol.toUpperCase() };
}

export async function getIndex(): Promise<SnapshotIndex> {
  const source = await resolveSnapshotSource();
  const raw = await fs.readFile(path.join(source.dir, "index.json"), "utf8");
  const index = JSON.parse(raw) as SnapshotIndex;
  return {
    ...index,
    universe: {
      ...index.universe,
      excluded: index.universe.excluded.map(upperSymbol),
    },
    tokens: index.tokens.map(upperSymbol),
  };
}

export async function getToken(id: string): Promise<TokenReport | null> {
  if (!/^[a-z0-9][a-z0-9-_]*$/i.test(id)) {
    return null;
  }
  const source = await resolveSnapshotSource();
  const tokenPath = path.join(source.dir, "tokens", `${id}.json`);
  if (!(await fileExists(tokenPath))) {
    return null;
  }
  const raw = await fs.readFile(tokenPath, "utf8");
  return upperSymbol(JSON.parse(raw) as TokenReport);
}
