// Project Gutenberg's own catalog file (https://www.gutenberg.org/cache/epub/feeds/),
// refreshed by Gutenberg every few days. We keep it in our database, so
// Gutenberg search and book pages don't depend on a third-party API.
import { personName } from "./gutenberg";
import type { CatalogRecord } from "./types";

export const PG_CATALOG_URL = "https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv.gz";

const PG = "https://www.gutenberg.org";

/** Parses CSV (RFC 4180: quoted fields may hold commas, quotes and newlines). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const LANGS: Record<string, "ar" | "en"> = { en: "en", ar: "ar" };

/** "Dryden, John, 1631-1700 [Translator]" → null (not an author); "Tolstoy, Leo, graf, 1828-1910" → "Leo Tolstoy". */
function author(entry: string): string | null {
  if (/\[[^\]]+\]/.test(entry)) return null;
  const name = entry.replace(/,?\s*(active |approximately )?(-?\d{1,4}\??( BCE)?)?-(\d{1,4}\??( BCE)?)?$/, "").trim();
  const [last, first] = name.split(/,\s*/);
  return first ? personName(`${last}, ${first}`) : last || null;
}

export type PgRecord = CatalogRecord & { popularity: number };

/** A catalog row (with its header's column names) → our record, or null for non-texts and other languages. */
export function fromPgRow(r: Record<string, string>): PgRecord | null {
  const id = r["Text#"]?.trim();
  if (!id || !/^\d+$/.test(id) || r.Type !== "Text") return null;
  // Books in several languages list them all ("en; fr"); take the first.
  const language = LANGS[(r.Language ?? "").split(";")[0].trim()];
  const title = (r.Title ?? "").replace(/\s*\n\s*/g, ": ").trim();
  if (!language || !title) return null;
  const entries = (r.Authors ?? "").split(";").map((a) => a.trim()).filter(Boolean);
  const authors = entries.map(author).filter((a): a is string => Boolean(a));
  const shelves = (r.Bookshelves ?? "").split(";").map((s) => s.trim()).filter(Boolean);
  const subjects = [
    ...new Set([
      ...shelves.filter((s) => s.startsWith("Category: ")).map((s) => s.slice("Category: ".length)),
      ...(r.Subjects ?? "").split(";").map((s) => s.split(" -- ")[0].trim()),
    ]),
  ].filter(Boolean);
  return {
    source: "gutenberg",
    sourceId: id,
    type: "book",
    title: title.slice(0, 500),
    altTitle: null,
    authors: authors.slice(0, 10),
    language,
    year: null,
    abstract: null,
    subjects: subjects.slice(0, 10),
    coverUrl: `${PG}/cache/epub/${id}/pg${id}.cover.medium.jpg`,
    pdfUrl: null,
    htmlUrl: `${PG}/cache/epub/${id}/pg${id}-images.html`,
    license: "public-domain",
    licenseUrl: null,
    attribution: "Project Gutenberg. Public domain in the USA.",
    sourceUrl: `${PG}/ebooks/${id}`,
    // Reading lists ("Best Books Ever", "Harvard Classics"…) weigh more than categories.
    popularity: shelves.reduce((n, s) => n + (s.startsWith("Category: ") ? 1 : 3), 0),
  };
}

/** Every English and Arabic text in the catalog file. */
export function readPgCatalog(csv: string): PgRecord[] {
  const [header, ...rows] = parseCsv(csv);
  if (!header?.includes("Text#")) throw new Error("Unexpected Gutenberg catalog format");
  return rows.map((cells) => fromPgRow(Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ""])))).filter((r): r is PgRecord => r !== null);
}

/** The rights line of a book's RDF record: some Gutenberg books are still under copyright. */
export const pgRdfUrl = (id: string) => `${PG}/ebooks/${encodeURIComponent(id)}.rdf`;
export const isPublicDomainRdf = (rdf: string) => /<dcterms:rights>\s*Public domain in the USA/i.test(rdf);
