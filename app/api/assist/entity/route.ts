import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AiBusyError } from "@/lib/ai/limits";
import { PROMPT_VERSION } from "@/lib/ai/prompts";
import { getProvider, type AiProvider, type GroundedEntity } from "@/lib/ai/provider";
import { AiPausedError, AiUnavailableError, AiUserLimitError, runAi } from "@/lib/ai/quota";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";

const KINDS = ["person", "place", "org", "event"] as const;

/** After Google Search fails (no billing on the key, the daily cap), skip it for this long. */
const GOOGLE_RETRY_MS = 60 * 60_000;
let googleDownUntil = 0;

const cacheKey = (...parts: (string | number)[]) => createHash("sha256").update(parts.join("\u0000")).digest("hex");

/**
 * Who or what a name on the page is, in the reader's language. From a Google
 * Search (Gemini's grounding) when the key allows it, kept for this reader
 * only as Google's terms ask; otherwise from the model's own knowledge,
 * shared by everyone. "not-found" when neither can tell with confidence.
 */
export async function GET(req: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const q = req.nextUrl.searchParams;
  const name = q.get("name")?.trim().slice(0, 160);
  const kind = KINDS.find((k) => k === q.get("kind"));
  /** The language to write in: the reader's interface language. */
  const out = q.get("out") === "ar" ? "ar" : "en";
  const alt = q.get("alt")?.trim().slice(0, 160) || undefined;
  if (!name || !kind) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const ai = await getProvider();
  if (!ai) return NextResponse.json({ status: "unavailable" }, { status: 503 });
  const headers = { "cache-control": "private, max-age=86400" };

  const google = await fromGoogle(ai, user.id, out, name, kind, alt);
  if (google !== undefined) return NextResponse.json({ status: google ? "found" : "not-found", source: "google", google }, { headers });

  const model = ai.model("smart");
  const key = cacheKey("entity-ai", model, PROMPT_VERSION, out, kind, name, alt ?? "");
  const hit = await db.explainCache.findUnique({ where: { key } });
  if (hit) return NextResponse.json(answer(hit.response as { found: boolean; text: string }), { headers });
  try {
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

/** The Google answer (null: not identified), or undefined when Google Search can't be used right now. */
async function fromGoogle(ai: AiProvider, userId: string, out: "ar" | "en", name: string, kind: string, alt?: string): Promise<GroundedEntity | null | undefined> {
  if (Date.now() < googleDownUntil || !ai.searchEntity) return undefined;
  const key = cacheKey("entity-google", userId, ai.model("fast"), out, kind, name, alt ?? "");
  const hit = await db.explainCache.findUnique({ where: { key } });
  if (hit) return (hit.response as { none?: true }).none ? null : (hit.response as GroundedEntity);
  try {
    // Called once, not through the AI queue: Google bills and caps searches
    // itself, and an error here means "not available now" (no billing on the
    // key, the daily cap), so the reader gets the model's own answer at once.
    const found = await ai.searchEntity(out, name, kind, alt);
    await db.explainCache
      .create({ data: { key, kind: "entity-google", model: ai.model("fast"), response: (found ?? { none: true }) as Prisma.InputJsonValue } })
      .catch(() => {});
    return found;
  } catch (e) {
    console.warn("Google Search lookup unavailable, using the model's own knowledge", e instanceof Error ? e.message : e);
    googleDownUntil = Date.now() + GOOGLE_RETRY_MS;
    return undefined;
  }
}
