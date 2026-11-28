import { backupCoverUrl } from "./covers";
import type { CatalogRecord } from "./types";

/** What a card shows: no abstracts or subjects, so pages and search results stay small. */
export type ExploreItem = Pick<CatalogRecord, "source" | "sourceId" | "type" | "title" | "authors" | "year" | "coverUrl" | "license" | "licenseUrl"> & {
  /** An Open Library cover to try when the source's own one fails (backupCoverUrl). */
  backupUrl: string | null;
  docId?: string | null;
};

/** A record trimmed to its card. */
export const toCard = (r: CatalogRecord, docId: string | null = null): ExploreItem => ({
  source: r.source,
  sourceId: r.sourceId,
  type: r.type,
  title: r.title,
  authors: r.authors.slice(0, 3),
  year: r.year,
  coverUrl: r.coverUrl,
  license: r.license,
  licenseUrl: r.licenseUrl,
  backupUrl: backupCoverUrl(r),
  docId,
});
