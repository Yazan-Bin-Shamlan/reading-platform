import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getWebSearch, DeepSeekError, type SearchedEntity } from "@/lib/ai/deepseek";
import { AiBusyError } from "@/lib/ai/limits";
import { PROMPT_VERSION, type SearchResult } from "@/lib/ai/prompts";
import { getProvider, type AiProvider, type GroundedEntity } from "@/lib/ai/provider";
import { AiPausedError, AiUnavailableError, AiUserLimitError, runAi, takeAllowance } from "@/lib/ai/quota";
import { requireUser } from "@/lib/auth";
import { searchWeb, tavilyConfigured, TavilyError } from "@/lib/search/tavily";
import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";

const KINDS = ["person", "place", "org", "event"] as const;
type Out = "ar" | "en";

/** After Google Search fails (no billing on the key, the daily cap), skip it for this long. */
const GOOGLE_RETRY_MS = 60 * 60_000;
let googleDownUntil = 0;

/** DeepSeek web searches a day, for everyone together: a ceiling on the bill. */
const DEEPSEEK_DAILY_LIMIT = Number(process.env.DEEPSEEK_DAILY_LIMIT) || 2000;
/** Bumped when the search prompt changes, so old answers aren't reused. */
const DEEPSEEK_VERSION = 1;
let deepseekDownUntil = 0;

/** Tavily searches a day for everyone together: the free plan has 1,000 a month. */
const TAVILY_DAILY_LIMIT = Number(process.env.TAVILY_DAILY_LIMIT) || 40;
/** Bumped when the intro-from-results prompt changes. */
const TAVILY_VERSION = 3;
let tavilyDownUntil = 0;

const cacheKey = (...parts: (string | number)[]) => createHash("sha256").update(parts.join("\u0000")).digest("hex");

/**
 * Who or what a name on the page is, in the reader's language. In order:
 * a DeepSeek web search (when DEEPSEEK_API_KEY is set; shared by everyone),
 * a Tavily web search that the model writes up (when TAVILY_API_KEY is set;
 * shared by everyone), a Google Search through Gemini (when the key has
 * billing; kept for this reader only, as Google's terms ask), then the
 * model's own knowledge.
 * "not-found" when the first that answers can't tell with confidence.
 */
export async function GET(req: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const q = req.nextUrl.searchParams;
  const name = q.get("name")?.trim().slice(0, 160);
  const kind = KINDS.find((k) => k === q.get("kind"));
  /** The language to write in: the reader's interface language. */
  const out: Out = q.get("out") === "ar" ? "ar" : "en";
  const alt = q.get("alt")?.trim().slice(0, 160) || undefined;
  if (!name || !kind) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const headers = { "cache-control": "private, max-age=86400" };
  const searched = (source: "deepseek" | "web" | "google", found: SearchedEntity | GroundedEntity | null) =>
    NextResponse.json({ status: found ? "found" : "not-found", source, searched: found }, { headers });

  const web = await fromDeepSeek(user.id, out, name, kind, alt);
  if (web !== undefined) return searched("deepseek", web);

  const ai = await getProvider();
  if (!ai) return NextResponse.json({ status: "unavailable" }, { status: 503 });

  try {
    const tavily = await fromTavily(ai, user.id, out, name, kind, alt);
    if (tavily) return searched("web", tavily);

    const google = await fromGoogle(ai, user.id, out, name, kind, alt);
    if (google !== undefined) return searched("google", google);

    const model = ai.model("smart");
    const key = cacheKey("entity-ai", model, PROMPT_VERSION, out, kind, name, alt ?? "");
    const hit = await db.explainCache.findUnique({ where: { key } });
    if (hit) return NextResponse.json(answer(hit.response as { found: boolean; text: string }), { headers });
    const intro = await runAi("smart", user.id, (p) => p.describeEntity(out, name, kind, alt));
    const found = intro.found && intro.text ? intro : { found: false, text: "" };
    await db.explainCache.create({ data: { key, kind: "entity-ai", model, response: found as Prisma.InputJsonValue } }).catch(() => {});
    return NextResponse.json(answer(found), { headers });
  } catch (e) {
    if (e instanceof AiPausedError) return NextResponse.json({ status: "paused", until: e.until.toISOString() }, { status: 503 });
    if (e instanceof AiUserLimitError) return NextResponse.json({ status: "limit" }, { status: 429 });
    if (e instanceof AiUnavailableError) return NextResponse.json({ status: "unavailable" }, { status: 503 });
    if (e instanceof AiBusyError) return NextResponse.json({ status: "busy" }, { status: 503 });
    console.error("Entity introduction failed", e);
    return NextResponse.json({ status: "error" }, { status: 502 });
  }
}

const answer = (intro: { found: boolean; text: string }) =>
  intro.found ? { status: "found", source: "ai", text: intro.text } : { status: "not-found", source: "ai" };

/** A cached answer: the entity, null for "not identified" (stored as {none: true}), undefined for no entry. */
async function cachedEntity<T>(key: string): Promise<T | null | undefined> {
  const hit = await db.explainCache.findUnique({ where: { key } });
  if (!hit) return undefined;
  return (hit.response as { none?: true }).none ? null : (hit.response as T);
}

const remember = (key: string, kind: string, model: string, found: object | null) =>
  db.explainCache
    .create({
      data: {
        key,
        kind,
        model,
        response: (found ?? { none: true }) as Prisma.InputJsonValue,
      },
    })
    .catch(() => {});

/** The DeepSeek answer (null: not identified), or undefined when its search can't be used right now. */
async function fromDeepSeek(userId: string, out: Out, name: string, kind: string, alt?: string): Promise<SearchedEntity | null | undefined> {
  const web = getWebSearch();
  if (!web || Date.now() < deepseekDownUntil) return undefined;
  // Not a Google result, so one answer can serve every reader.
  const key = cacheKey("entity-deepseek", web.model, DEEPSEEK_VERSION, out, kind, name, alt ?? "");
  const hit = await cachedEntity<SearchedEntity>(key);
  if (hit !== undefined) return hit;
  // Over today's caps: the model's own knowledge still answers (or says the reader's limit is reached).
  if (!(await takeAllowance(`${web.model}-search`, userId, DEEPSEEK_DAILY_LIMIT))) return undefined;
  try {
    const found = await web.searchEntity(out, name, kind, alt);
    await remember(key, "entity-deepseek", web.model, found);
    return found;
  } catch (e) {
    // A bad key or an empty balance won't fix itself soon; a busy moment or a blank answer might.
    const status = e instanceof DeepSeekError ? e.status : 0;
    deepseekDownUntil = Date.now() + (status === 401 || status === 402 ? 60 * 60_000 : status === 429 || status >= 500 ? 2 * 60_000 : 0);
    console.warn("DeepSeek search unavailable, trying the next source", status || "", e instanceof Error ? e.message : e);
    return undefined;
  }
}

/**
 * An introduction the model wrote from a Tavily web search, with the pages it
 * used. Undefined when Tavily isn't set up or available, or its results don't
 * clearly describe the name: the next source is tried then. The search itself
 * is kept apart from the write-up, so the Arabic and English cards share one.
 * The model's errors (paused, the reader's limit) are thrown.
 */
async function fromTavily(ai: AiProvider, userId: string, out: Out, name: string, kind: string, alt?: string): Promise<SearchedEntity | undefined> {
  if (!tavilyConfigured()) return undefined;
  const model = ai.model("smart");
  const key = cacheKey("entity-tavily", model, TAVILY_VERSION, out, kind, name, alt ?? "");
  const hit = await cachedEntity<SearchedEntity>(key);
  if (hit !== undefined) return hit ?? undefined;

  const resultsKey = cacheKey("tavily-results", TAVILY_VERSION, kind, name, alt ?? "");
  const saved = await db.explainCache.findUnique({
    where: { key: resultsKey },
  });
  let results = saved ? (saved.response as { results: SearchResult[] }).results : undefined;
  if (!results) {
    if (Date.now() < tavilyDownUntil) return undefined;
    // Over today's share of the free plan: the model's own knowledge answers instead.
    if (!(await takeAllowance("tavily-search", userId, TAVILY_DAILY_LIMIT))) return undefined;
    try {
      results = await searchWeb(name, kind, alt);
    } catch (e) {
      // A bad key, or the month's credits used up (432/433), won't change soon; a busy moment will.
      const status = e instanceof TavilyError ? e.status : 0;
      tavilyDownUntil = Date.now() + (status === 401 || status === 432 || status === 433 ? 6 * 60 * 60_000 : status === 429 ? 60_000 : 2 * 60_000);
      console.warn("Tavily search unavailable, trying the next source", status || "", e instanceof Error ? e.message : e);
      return undefined;
    }
    await db.explainCache
      .create({
        data: {
          key: resultsKey,
          kind: "tavily-results",
          model: "tavily",
          response: { results } as Prisma.InputJsonValue,
        },
      })
      .catch(() => {});
  }
  if (results.length === 0) return undefined;

  const intro = await runAi("smart", userId, (p) => p.introFromResults(out, name, kind, alt, results));
  let found: SearchedEntity | null = null;
  if (intro.found && intro.text) {
    const used = [...new Set(intro.sources)].map((n) => results[n - 1]).filter(Boolean);
    found = {
      text: intro.text,
      sources: (used.length ? used : results.slice(0, 3)).map(({ title, url }) => ({ title, url })),
    };
  }
  await remember(key, "entity-tavily", model, found);
  return found ?? undefined;
}

/** The Google answer (null: not identified), or undefined when Google Search can't be used right now. */
async function fromGoogle(ai: AiProvider, userId: string, out: Out, name: string, kind: string, alt?: string): Promise<GroundedEntity | null | undefined> {
  if (Date.now() < googleDownUntil || !ai.searchEntity) return undefined;
  const key = cacheKey("entity-google", userId, ai.model("fast"), out, kind, name, alt ?? "");
  const hit = await cachedEntity<GroundedEntity>(key);
  if (hit !== undefined) return hit;
  try {
    // Called once, not through the AI queue: Google bills and caps searches
    // itself, and an error here means "not available now" (no billing on the
    // key, the daily cap), so the reader gets the model's own answer at once.
    const found = await ai.searchEntity(out, name, kind, alt);
    await remember(key, "entity-google", ai.model("fast"), found);
    return found;
  } catch (e) {
    console.warn("Google Search lookup unavailable, using the model's own knowledge", e instanceof Error ? e.message : e);
    googleDownUntil = Date.now() + GOOGLE_RETRY_MS;
    return undefined;
  }
}
