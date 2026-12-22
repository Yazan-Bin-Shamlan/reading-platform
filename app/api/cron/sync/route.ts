import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { isLocalMode } from "@/lib/mode";
import { interestIds } from "@/lib/interests";
import { recommend } from "@/lib/sources/recommend";
import { syncAco, syncGutenberg, syncSource, type SyncedSource } from "@/lib/sources/sync";

export const maxDuration = 300;
const KEEP_EXPIRED_MS = 7 * 86_400_000;

/**
 * Daily catalog sync (Vercel Cron sends `Authorization: Bearer CRON_SECRET`).
 * `?source=doab` runs one source; repeated calls continue a long first harvest.
 * Gutenberg's catalog file is loaded every few days (`?source=gutenberg` forces it),
 * Arabic Collections Online's catalog once a month (`?source=aco`).
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authorized = secret ? req.headers.get("authorization") === `Bearer ${secret}` : isLocalMode;
  if (!authorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const only = req.nextUrl.searchParams.get("source");
  const results = [];
  // Alongside the others: another host, and its first load takes minutes.
  const aco = !only || only === "aco" ? syncAco(200_000, { force: only === "aco" }) : null;
  if (!only || only === "gutenberg") results.push(await syncGutenberg({ force: only === "gutenberg" }));
  const sources: SyncedSource[] = only === "doab" || only === "arxiv" ? [only] : only ? [] : ["doab", "arxiv"];
  for (const s of sources) results.push(await syncSource(s, 120_000 / sources.length));
  if (aco) results.push(await aco);
  // Expired copies are kept a few days more: they're shown while a source is down (see cachedStale).
  await db.sourceCache.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - KEEP_EXPIRED_MS) } } });
  // Fill the suggested-books cache, so readers' home pages don't wait on the sources.
  if (!only) for (const id of interestIds) await recommend(id, "ar").catch(() => null);
  return NextResponse.json({ results });
}
