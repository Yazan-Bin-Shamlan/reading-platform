import { fold } from "@/lib/text/search";
import type { CatalogRecord } from "./types";

/**
 * Text as readers type it: no diacritics, hamza seats, Latin accents or
 * punctuation ("Dīwān Abī Tammām" → "diwan abi tammam", "أبو العلاء" → "ابو العلاء").
 * Library catalogs write "and" apart ("الشيخ و البحر"), readers don't: joined in both.
 */
export const searchable = (text: string) =>
  fold(text)
    .text.replace(/[ʻʼʿʾ‘’'`ء]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/(^| )و (?=\S)/g, "$1و")
    .trim();

/** What a catalog item is found by, its title first (earlier matches rank higher). */
export const searchTextOf = (r: Pick<CatalogRecord, "title" | "altTitle" | "authors" | "subjects">) =>
  [r.title, r.altTitle ?? "", ...r.authors, ...r.subjects].map(searchable).filter(Boolean).join(" ");

const VOLUME = /[\s/:؛،,‏]*\b(?:v|vol|pt)\.\s*(\d+).*$/iu;

/** "ملوك العرب : v.2" → "ملوك العرب": a book's volumes share this title. */
export const withoutVolume = (title: string) => title.replace(VOLUME, "").trim();

/** Volume 2 and up of a book. */
export const isLaterVolume = (title: string) => Number(VOLUME.exec(title)?.[1] ?? 1) > 1;
