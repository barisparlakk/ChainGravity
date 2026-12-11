/**
 * Saves a 112px WebP logo for every token in the snapshot to public/logos.
 * Run it after a new snapshot: npm run logos. Logos already on disk are kept.
 */
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { SnapshotIndex } from "../lib/types";

const OUT = path.join(process.cwd(), "public", "logos");
const SIZE = 112;

async function exists(file: string) {
  return fs.access(file).then(
    () => true,
    () => false
  );
}

const index = JSON.parse(
  await fs.readFile(path.join(process.cwd(), "data", "snapshot", "index.json"), "utf8")
) as SnapshotIndex;

await fs.mkdir(OUT, { recursive: true });
let saved = 0;
const missing: string[] = [];

for (const token of index.tokens) {
  const file = path.join(OUT, `${token.id}.webp`);
  if (await exists(file)) continue;
  try {
    if (!token.image) throw new Error("no image in the snapshot");
    const res = await fetch(token.image);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const image = sharp(Buffer.from(await res.arrayBuffer())).resize(SIZE, SIZE, { fit: "cover" });
    await fs.writeFile(file, await image.webp({ quality: 82 }).toBuffer());
    saved++;
  } catch (err) {
    missing.push(`${token.id}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

console.log(`${saved} saved, ${index.tokens.length - saved - missing.length} already there.`);
if (missing.length > 0) {
  console.error(`No logo for:\n${missing.join("\n")}`);
  process.exitCode = 1;
}
