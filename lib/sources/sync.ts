import "server-only";
import { gunzipSync } from "node:zlib";
import { db } from "@/lib/db";
import { acoListUrl, fromAco, readAcoCursor, type AcoCursor, type AcoDoc } from "./aco";
import { ARXIV_OAI, fromArxiv } from "./arxiv";
import { DOAB_OAI, doabHandle, fromDoab } from "./doab";
import { PG_CATALOG_URL, readPgCatalog } from "./gutenberg-catalog";
import { getJson, getText, sourceFetch } from "./http";
import { saveRecord } from "./index";
import { listRecordsUrl, parseOai } from "./oai";
import { searchTextOf } from "./search-text";
import type { CatalogRecord } from "./types";

// Daily, incremental harvesting of the catalogs that can't be searched live:
// only records changed since the last run, page by page, within a time budget
// (a run that runs out of time continues from where it stopped next time).

type Cursor = { from: string | null; token: string | null; latest: string | null };

const SOURCES = {
  doab: {
    base: DOAB_OAI,
    prefix: "xoai",
    // DOAB wants full timestamps for `from`.
    stamp: (d: Date) => d.toISOString().replace(/\.\d+Z$/, "Z"),
    firstDays: Number(process.env.SYNC_DOAB_FIRST_DAYS) || 60,
    map: (id: string, meta: unknown) => fromDoab(meta, doabHandle(id)),
  },
  arxiv: {
    base: ARXIV_OAI,
    prefix: "arXiv",
    stamp: (d: Date) => d.toISOString().slice(0, 10),
    firstDays: Number(process.env.SYNC_ARXIV_FIRST_DAYS) || 7,
    map: (_id: string, meta: unknown) => fromArxiv(meta),
  },
} as const;
export type SyncedSource = keyof typeof SOURCES;

export async function syncSource(source: SyncedSource, budgetMs: number) {
  const cfg = SOURCES[source];
  const started = Date.now();
  const state = await db.syncState.findUnique({ where: { source } });
  const cursor: Cursor = state?.cursor
    ? JSON.parse(state.cursor)
    : { from: cfg.stamp(new Date(Date.now() - cfg.firstDays * 86_400_000)), token: null, latest: null };
  let { token, latest } = cursor;
  let seen = 0;
  let kept = 0;
  let error: string | null = null;

  try {
    do {
      const page = parseOai(await getText(listRecordsUrl(cfg.base, cfg.prefix, cursor.from, token)));
      if (page.error && page.error !== "noRecordsMatch") throw new Error(`OAI error: ${page.error}`);
      for (const rec of page.records) {
        seen++;
        if (!latest || rec.datestamp > latest) latest = rec.datestamp;
        if (rec.deleted) continue;
        const record: CatalogRecord | null = cfg.map(rec.identifier, rec.metadata);
        if (!record) continue;
        await saveRecord(record);
        kept++;
      }
      token = page.resumptionToken;
    } while (token && Date.now() - started < budgetMs);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  // Finished the window: next time, start from the newest record seen.
  const next: Cursor = token ? { ...cursor, token, latest } : { from: latest ?? cursor.from, token: null, latest: null };
  await db.syncState.upsert({
    where: { source },
    create: { source, cursor: JSON.stringify(next), lastRunAt: new Date(), lastError: error },
    update: { cursor: JSON.stringify(next), lastRunAt: new Date(), lastError: error },
  });
  return { source, seen, kept, done: !token, error };
}

const PG_BATCH = 1000;
/** Gutenberg refreshes its catalog file every few days. */
const PG_EVERY_MS = 3 * 86_400_000;

/**
 * Loads Project Gutenberg's catalog file into ours: new books are added, and
 * every book's popularity is brought up to date. Skipped if done recently.
 */
export async function syncGutenberg({ force = false } = {}) {
  const source = "gutenberg";
  const state = await db.syncState.findUnique({ where: { source } });
  if (!force && state?.lastRunAt && !state.lastError && Date.now() - state.lastRunAt.getTime() < PG_EVERY_MS) {
    return { source, seen: 0, kept: 0, done: true, error: null, skipped: true };
  }
  let seen = 0;
  let kept = 0;
  let error: string | null = null;
  try {
    const res = await sourceFetch(PG_CATALOG_URL, { accept: "application/gzip", timeoutMs: 90_000, retries: 1 });
    const records = readPgCatalog(gunzipSync(Buffer.from(await res.arrayBuffer())).toString("utf8"));
    seen = records.length;
    const known = new Set((await db.catalogItem.findMany({ where: { source }, select: { sourceId: true } })).map((r) => r.sourceId));
    const fresh = records.filter((r) => !known.has(r.sourceId));
    for (let i = 0; i < fresh.length; i += PG_BATCH) {
      const { count } = await db.catalogItem.createMany({
        data: fresh.slice(i, i + PG_BATCH).map((r) => ({ ...r, attribution: r.attribution || null })),
        skipDuplicates: true,
      });
      kept += count;
    }
    // Books we already had (some added from Gutendex earlier): refresh their ranking.
    const old = records.filter((r) => known.has(r.sourceId));
    for (let i = 0; i < old.length; i += PG_BATCH * 10) {
      const part = old.slice(i, i + PG_BATCH * 10);
      await db.$executeRaw`
        UPDATE "CatalogItem" AS c SET "popularity" = v.p
        FROM unnest(${part.map((r) => r.sourceId)}::text[], ${part.map((r) => r.popularity)}::int[]) AS v(id, p)
        WHERE c."source" = 'gutenberg' AND c."sourceId" = v.id AND c."popularity" >= 0 AND c."popularity" <> v.p`;
    }
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  await db.syncState.upsert({
    where: { source },
    create: { source, lastRunAt: new Date(), lastError: error },
    update: { lastRunAt: new Date(), lastError: error },
  });
  return { source, seen, kept, done: true, error };
}

const ACO_ROWS = 200;
const ACO_TIMEOUT_MS = 60_000;
/** The collection rarely changes: look for new books once a month. */
const ACO_EVERY_MS = 30 * 86_400_000;

type AcoPage = { numFound?: number; docs?: AcoDoc[] };

/**
 * Copies Arabic Collections Online's catalog (about 17,700 books) into ours,
 * a page at a time within the time budget; the next run continues from there.
 * When ACO is down, it stops and the next run tries the same page again.
 */
export async function syncAco(budgetMs: number, { force = false } = {}) {
  const source = "aco";
  const started = Date.now();
  let cursor: AcoCursor = readAcoCursor((await db.syncState.findUnique({ where: { source } }))?.cursor);
  if (!force && cursor.start === 0 && cursor.completedAt && Date.now() - Date.parse(cursor.completedAt) < ACO_EVERY_MS) {
    return { source, seen: 0, kept: 0, done: true, error: null, skipped: true };
  }
  let seen = 0;
  let kept = 0;
  let done = false;
  let error: string | null = null;
  const save = (lastError: string | null) => {
    const data = { cursor: JSON.stringify(cursor), lastRunAt: new Date(), lastError };
    return db.syncState.upsert({ where: { source }, create: { source, ...data }, update: data });
  };
  try {
    do {
      const body = await getJson<AcoPage & { response?: AcoPage }>(acoListUrl(cursor.start, ACO_ROWS), ACO_TIMEOUT_MS);
      const { numFound = 0, docs = [] } = body.response ?? body;
      if (!numFound || (!docs.length && cursor.start < numFound)) throw new Error(`ACO: no books at ${cursor.start} of ${numFound}`);
      const records = docs.map(fromAco).filter((r): r is CatalogRecord => r !== null);
      kept += await saveAco(records);
      seen += docs.length;
      // The API may send fewer than asked for, so go by what came.
      const start = cursor.start + docs.length;
      done = start >= numFound;
      cursor = done ? { start: 0, completedAt: new Date().toISOString() } : { ...cursor, start };
      await save(null);
    } while (!done && Date.now() - started < budgetMs);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    await save(error);
  }
  return { source, seen, kept, done, error };
}

/** Adds new books, and makes ones saved before (when someone opened them) searchable. */
async function saveAco(records: CatalogRecord[]) {
  const ids = records.map((r) => r.sourceId);
  const unsearchable = await db.catalogItem.findMany({ where: { source: "aco", sourceId: { in: ids }, searchText: null }, select: { sourceId: true } });
  const { count } = await db.catalogItem.createMany({ data: records.map((r) => ({ ...r, searchText: searchTextOf(r) })), skipDuplicates: true });
  for (const { sourceId } of unsearchable) await saveRecord(records.find((r) => r.sourceId === sourceId)!);
  return count + unsearchable.length;
}
