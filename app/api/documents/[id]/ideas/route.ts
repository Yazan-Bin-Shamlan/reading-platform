import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { IDEAS_VERSION } from "@/lib/ai/prompts";
import { getProvider } from "@/lib/ai/provider";
import { AiBusyError } from "@/lib/ai/limits";
import { AiPausedError, AiUnavailableError, AiUserLimitError, runAi } from "@/lib/ai/quota";
import { placeIdeas, sectionText, type PlacedIdeas } from "@/lib/assist/ideas";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { TocEntry } from "@/lib/library/schemas";
import { sectionOf } from "@/lib/reader/chapters";
import { extractLater, textReady } from "@/lib/text/extract";

// A whole chapter can take the model half a minute.
export const maxDuration = 60;

const schema = z.object({
  page: z.number().int().min(0),
  /** The language to write in: the reader's interface language. */
  lang: z.enum(["ar", "en"]),
});

/** Fewer words than this and there's nothing worth distilling (a title page, a scan). */
const MIN_WORDS = 120;

/**
 * The key ideas of the chapter `page` is in: a summary, the useful ideas with
 * their benefit and an example checked against the book, and questions to
 * check understanding. Cached per book, chapter and language, for everyone.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/documents/[id]/ideas">) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { page, lang } = parsed.data;
  const { id } = await ctx.params;

  const doc = await db.document.findFirst({
    where: { id, userId: user.id },
    select: { assistEnabled: true, content: { select: { id: true, format: true, textVersion: true, pageCount: true, toc: true } } },
  });
  const content = doc?.content;
  if (!doc || !content) return NextResponse.json({ error: "not-found" }, { status: 404 });
  if (!doc.assistEnabled) return NextResponse.json({ status: "off" }, { status: 403 });
  if (!textReady(content)) {
    extractLater(content.id);
    return NextResponse.json({ status: "pending" }, { status: 202 });
  }
  const ai = await getProvider();
  if (!ai) return NextResponse.json({ status: "unavailable" }, { status: 503 });

  const section = sectionOf((content.toc as TocEntry[] | null) ?? [], page, content.pageCount ?? page + 1);
  const pages = (
    await db.contentPage.findMany({
      where: { contentId: content.id, pageIndex: { gte: section.from, lt: section.to } },
      orderBy: { pageIndex: "asc" },
      select: { pageIndex: true, text: true, words: true },
    })
  ).map((p) => ({ i: p.pageIndex, text: p.text, words: p.words }));
  if (pages.reduce((n, p) => n + p.words, 0) < MIN_WORDS) return NextResponse.json({ status: "empty", section });

  const model = ai.model("fast");
  const key = createHash("sha256")
    .update(["ideas", model, IDEAS_VERSION, content.id, section.from, section.to, lang].join("\u0000"))
    .digest("hex");
  const hit = await db.explainCache.findUnique({ where: { key } });
  if (hit) return NextResponse.json({ status: "ok", section, result: hit.response });

  try {
    const raw = await runAi("fast", user.id, (p) => p.keyIdeas(lang, section.title, sectionText(pages)));
    const result: PlacedIdeas = placeIdeas(raw, pages);
    if (!result.summary && !result.ideas.length) return NextResponse.json({ status: "empty", section });
    await db.explainCache
      .create({ data: { key, kind: "ideas", model, response: result as unknown as Prisma.InputJsonValue } })
      .catch(() => {});
    return NextResponse.json({ status: "ok", section, result });
  } catch (e) {
    if (e instanceof AiPausedError) return NextResponse.json({ status: "paused", until: e.until.toISOString() }, { status: 503 });
    if (e instanceof AiUserLimitError) return NextResponse.json({ status: "limit" }, { status: 429 });
    if (e instanceof AiUnavailableError) return NextResponse.json({ status: "unavailable" }, { status: 503 });
    if (e instanceof AiBusyError) return NextResponse.json({ status: "aiBusy" }, { status: 503 });
    console.error("Key ideas failed", e);
    return NextResponse.json({ status: "error" }, { status: 502 });
  }
}
