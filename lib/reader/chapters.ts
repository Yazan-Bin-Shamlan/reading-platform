import type { TocEntry } from "@/lib/library/schemas";
import { chapterEnd } from "./time-left";

/** A chapter longer than this is taken in blocks of BLOCK pages, so each part's key ideas stay focused. */
const MAX_PAGES = 30;
const BLOCK = 20;

export type Section = { from: number; to: number; title: string | null };

/**
 * The part of the book `page` belongs to, for its key ideas: its top-level
 * contents entry (pages [from, to)), or blocks of 20 pages when the book has
 * no contents or the chapter is long. Stable for every page in it, so it can
 * be cached once.
 */
export function sectionOf(toc: TocEntry[], page: number, pageCount: number): Section {
  const entry = toc.filter((e) => e.page <= page).sort((a, b) => b.page - a.page)[0];
  const from = entry?.page ?? 0;
  const to = chapterEnd(toc, page, pageCount);
  if (entry && to - from <= MAX_PAGES) return { from, to, title: entry.title };
  const start = from + Math.floor((page - from) / BLOCK) * BLOCK;
  return { from: start, to: Math.min(to, start + BLOCK), title: entry?.title ?? null };
}
