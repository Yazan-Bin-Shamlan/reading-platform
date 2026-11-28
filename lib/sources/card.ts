import { backupCoverUrl, mainTitle } from "./covers";
import { plainTitle } from "./europepmc";
import type { CatalogRecord } from "./types";

/** What a card shows: no abstracts or subjects, so pages and search results stay small. */
export type ExploreItem = Pick<CatalogRecord, "source" | "sourceId" | "type" | "title" | "authors" | "year" | "coverUrl" | "license" | "licenseUrl"> & {
  /** An Open Library cover to try when the source's own one fails (backupCoverUrl). */
  backupUrl: string | null;
  docId?: string | null;
};

const CARD_TITLE_MAX = 70;

/**
 * The title as a card shows it: without its subtitle ("Rewriting Maimonides:
 * Early Modern to Contemporary" → "Rewriting Maimonides"), and cut at a word
 * near 70 characters. The item's own page shows it in full.
 */
export function cardTitle(title: string): string {
  const main = mainTitle(title);
  const t = main.length >= 12 ? main : title;
  if (t.length <= CARD_TITLE_MAX) return t;
  const cut = t.slice(0, CARD_TITLE_MAX);
  const space = cut.lastIndexOf(" ");
  return `${(space > 40 ? cut.slice(0, space) : cut).replace(/[\s,،;:.\-–—]+$/, "")}…`;
}

/** A record trimmed to its card. */
export const toCard = (r: CatalogRecord, docId: string | null = null): ExploreItem => ({
  source: r.source,
  sourceId: r.sourceId,
  type: r.type,
  // Shelves saved before Europe PMC titles were cleaned may still carry escaped markup.
  title: cardTitle(r.source === "europepmc" ? plainTitle(r.title) : r.title),
  authors: r.authors.slice(0, 3),
  year: r.year,
  coverUrl: r.coverUrl,
  license: r.license,
  licenseUrl: r.licenseUrl,
  backupUrl: backupCoverUrl(r),
  docId,
});
