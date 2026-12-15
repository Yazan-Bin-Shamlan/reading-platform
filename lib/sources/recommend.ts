import "server-only";
import type { InterestId } from "@/lib/interests";
import { db } from "@/lib/db";
import { CATEGORIES } from "./categories";
import { cachedStale } from "./http";
import { searchSource, toRecord } from "./index";
import type { CatalogRecord } from "./types";

const TTL = 24 * 3600;
/** How long a page waits for an interest's Arabic books that aren't cached yet (they fill in for the next visit). */
const WAIT_MS = 4000;
export const PER_INTEREST = 16;

const take = (items: CatalogRecord[]) => items.filter((r) => r.pdfUrl || r.htmlUrl);

/** The interest's well-known Gutenberg books, then its most popular ones. */
async function english(interest: InterestId) {
  const { featured } = CATEGORIES[interest];
  const [picked, popular] = await Promise.all([
    db.catalogItem.findMany({ where: { source: "gutenberg", sourceId: { in: featured }, popularity: { gte: 0 } } }),
    searchSource("gutenberg", { query: "", page: 1, language: "en", category: interest }),
  ]);
  const first = featured.map((id) => picked.find((r) => r.sourceId === id)).filter((r) => r !== undefined).map(toRecord);
  const ids = new Set(first.map((r) => r.sourceId));
  return take([...first, ...popular.items.filter((r) => !ids.has(r.sourceId))]);
}

/**
 * Books to suggest for an interest: Arabic ones (Arabic Collections Online,
 * cached for a day) and English ones (Gutenberg, from our own catalog), the
 * reader's language first. Only books that open in Qiraa.
 */
export async function recommend(interest: InterestId, locale: "ar" | "en"): Promise<CatalogRecord[]> {
  const [ar, en] = await Promise.all([
    cachedStale(`recommend:aco:${interest}:v1`, TTL, async () => take((await searchSource("aco", { query: "", page: 1, category: interest })).items), {
      fallback: [],
      waitMs: WAIT_MS,
    }),
    english(interest).catch(() => []),
  ]);
  const half = PER_INTEREST / 2;
  // Fill from the other language when one has fewer than half.
  const first = locale === "ar" ? ar : en;
  const second = locale === "ar" ? en : ar;
  const a = first.slice(0, Math.max(half, PER_INTEREST - second.length));
  return [...a, ...second.slice(0, PER_INTEREST - a.length)];
}
