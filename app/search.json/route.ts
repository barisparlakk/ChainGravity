import { getIndex } from "@/lib/data";

export const dynamic = "force-static";

export interface SearchEntry {
  id: string;
  symbol: string;
  name: string;
  regime: string;
}

/** The list behind the header search, fetched once when someone focuses the box. */
export async function GET() {
  const { tokens } = await getIndex();
  const entries: SearchEntry[] = [...tokens]
    .sort((a, b) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0))
    .map(({ id, symbol, name, regime }) => ({ id, symbol, name, regime }));
  return Response.json(entries);
}
