import type { SearchResult } from "@/lib/ai/prompts";

export const MAX_RESULTS = 5;
/** Each result's text, cut to keep the model's prompt small. */
const MAX_CONTENT = 900;

/** The usable results: web addresses with some text, trimmed. */
export function readResults(reply: unknown): SearchResult[] {
  const results = (reply as { results?: unknown })?.results;
  if (!Array.isArray(results)) return [];
  const out: SearchResult[] = [];
  for (const r of results as { title?: unknown; url?: unknown; content?: unknown }[]) {
    if (typeof r?.url !== "string" || typeof r.content !== "string" || !r.content.trim()) continue;
    let url: URL;
    try {
      url = new URL(r.url);
    } catch {
      continue;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") continue;
    const title = typeof r.title === "string" && r.title.trim() ? r.title.trim().slice(0, 120) : url.hostname.replace(/^www\./, "");
    out.push({ title, url: url.href, content: r.content.replace(/\s+/g, " ").trim().slice(0, MAX_CONTENT) });
    if (out.length >= MAX_RESULTS) break;
  }
  return out;
}
