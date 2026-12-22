import "server-only";
import type { InterestId } from "@/lib/interests";
import { db } from "@/lib/db";
import { CATEGORIES } from "./categories";
import { cachedStale } from "./http";
import { hasCatalog, searchSource, toRecord } from "./index";
import { isLaterVolume, withoutVolume } from "./search-text";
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

/** The interest's Arabic books that open in Qiraa: from volume one, no periodicals. */
async function arabic(interest: InterestId) {
  const { items } = await searchSource("aco", { query: "", page: 1, category: interest });
  const seen = new Set<string>();
  return take(items).filter((r) => {
    const key = withoutVolume(r.title);
    return !isLaterVolume(r.title) && !r.subjects.some((s) => s.includes("Periodicals")) && !seen.has(key) && Boolean(seen.add(key));
  });
}

/**
 * Books to suggest for an interest: Arabic ones (Arabic Collections Online)
 * and English ones (Gutenberg), both from our own catalog, the reader's
 * language first. Until ACO's catalog is loaded, its books come from its live
 * search, cached for a day.
 */
export async function recommend(interest: InterestId, locale: "ar" | "en"): Promise<CatalogRecord[]> {
  const [ar, en] = await Promise.all([
    hasCatalog("aco").then((ours) =>
      ours ? arabic(interest) : cachedStale(`recommend:aco:${interest}:v1`, TTL, () => arabic(interest), { fallback: [], waitMs: WAIT_MS }),
    ),
    english(interest).catch(() => []),
  ]);
  const half = PER_INTEREST / 2;
  // Fill from the other language when one has fewer than half.
  const first = locale === "ar" ? ar : en;
  const second = locale === "ar" ? en : ar;
  const a = first.slice(0, Math.max(half, PER_INTEREST - second.length));
  return [...a, ...second.slice(0, PER_INTEREST - a.length)];
}
