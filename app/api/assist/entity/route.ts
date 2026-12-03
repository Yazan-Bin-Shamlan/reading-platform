import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getProvider, type GroundedEntity } from "@/lib/ai/provider";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { lookupEntity, WikimediaBusyError } from "@/lib/entities/lookup";
import type { Prisma } from "@/lib/generated/prisma/client";

const KINDS = ["person", "place", "org", "event"] as const;

/** After Google Search fails (no billing on the key, the daily cap), use Wikipedia for this long. */
const GOOGLE_RETRY_MS = 60 * 60_000;
let googleDownUntil = 0;

/**
 * Who or what a name on the page is. From a Google Search (Gemini's
 * grounding) when it's available, kept for this reader only as Google's terms
 * ask; otherwise from Wikidata and Wikipedia.
 */
export async function GET(req: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const q = req.nextUrl.searchParams;
  const name = q.get("name")?.trim().slice(0, 160);
  const kind = KINDS.find((k) => k === q.get("kind"));
  const lang = q.get("lang") === "ar" ? "ar" : "en";
  /** The language to write in: the reader's interface language. */
  const out = q.get("out") === "ar" ? "ar" : "en";
  const altName = q.get("alt")?.trim().slice(0, 160);
  const alt = altName ? { name: altName, lang: /[؀-ۿ]/.test(altName) ? ("ar" as const) : ("en" as const) } : undefined;
  if (!name || !kind) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const google = await fromGoogle(user.id, out, name, kind, altName);
  if (google !== undefined) {
    return NextResponse.json(
      { status: google ? "found" : "not-found", source: "google", google },
      { headers: { "cache-control": "private, max-age=86400" } },
    );
  }

  const entity = await lookupEntity(name, kind, lang, alt).catch((e) => {
    if (!(e instanceof WikimediaBusyError)) console.error("Entity lookup failed", e);
    return e instanceof WikimediaBusyError ? ("busy" as const) : undefined;
  });
  if (entity === "busy") return NextResponse.json({ status: "busy" }, { status: 503 });
  if (entity === undefined) return NextResponse.json({ status: "error" }, { status: 502 });
  return NextResponse.json(
    { status: entity ? "found" : "not-found", source: "wikipedia", entity },
    { headers: { "cache-control": "private, max-age=86400" } },
  );
}

/** The Google answer (null: not identified), or undefined when Google Search can't be used right now. */
async function fromGoogle(userId: string, out: "ar" | "en", name: string, kind: string, alt?: string): Promise<GroundedEntity | null | undefined> {
  if (Date.now() < googleDownUntil) return undefined;
  const ai = await getProvider();
  if (!ai?.searchEntity) return undefined;
  const key = createHash("sha256")
    .update(["entity-google", userId, ai.model("fast"), out, kind, name, alt ?? ""].join("\u0000"))
    .digest("hex");
  const hit = await db.explainCache.findUnique({ where: { key } });
  if (hit) return (hit.response as { none?: true }).none ? null : (hit.response as GroundedEntity);
  try {
    // Called once, not through the AI queue: Google bills and caps searches
    // itself, and an error here means "not available now" (no billing on the
    // key, the daily cap), so the reader gets Wikipedia at once instead of retries.
    const found = await ai.searchEntity(out, name, kind, alt);
    await db.explainCache
      .create({ data: { key, kind: "entity-google", model: ai.model("fast"), response: (found ?? { none: true }) as Prisma.InputJsonValue } })
      .catch(() => {});
    return found;
  } catch (e) {
    console.warn("Google Search lookup unavailable, using Wikipedia", e instanceof Error ? e.message : e);
    googleDownUntil = Date.now() + GOOGLE_RETRY_MS;
    return undefined;
  }
}
