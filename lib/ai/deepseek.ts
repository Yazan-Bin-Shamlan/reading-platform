import "server-only";
import type { DocLang } from "./prompts";
import { readSearchReply, type SearchedEntity } from "./deepseek-reply";

export type { SearchedEntity };

// Web search runs on the Flash model only, with thinking off (docs checked 2026-12-06).
const MODEL = process.env.DEEPSEEK_MODEL || "deepseek-flash";
const ENDPOINT = "https://api.deepseek.com/chat/completions";
// A search and a few sentences.
const TIMEOUT_MS = 25_000;

/** A DeepSeek API error, with its HTTP status (401 bad key, 402 no balance, 429 busy). */
export class DeepSeekError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const SYSTEM: Record<DocLang, string> = {
  ar: "ابحث في الويب ثم اكتب تعريفًا قصيرًا دقيقًا (جملتان إلى أربع) بعربية بسيطة بالشخص أو المكان أو الجهة أو الحدث المذكور: من هو أو ما هو، وأهم التواريخ، وبماذا يُعرف. اكتب نصًا عاديًا بلا عناوين ولا تنسيق ولا روابط. إن لم تستطع تحديده بثقة فاكتب NOT_FOUND فقط.",
  en: "Search the web, then write a short, accurate introduction (two to four sentences, simple English) to the person, place, organisation or event named: who or what it is, key dates, and what it is known for. Plain text: no headings, formatting or links. If you can't identify it with confidence, reply NOT_FOUND only.",
};

export type WebSearch = {
  model: string;
  searchEntity(out: DocLang, name: string, kind: string, alt?: string): Promise<SearchedEntity | null>;
};

/** People, places, organisations and events from a DeepSeek web search, or null when DEEPSEEK_API_KEY isn't set. */
export function getWebSearch(): WebSearch | null {
  const key = process.env.DEEPSEEK_API_KEY?.trim();
  if (!key) return null;
  return {
    model: MODEL,
    async searchEntity(out, name, kind, alt) {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({
          model: MODEL,
          thinking: { type: "disabled" },
          tools: [{ type: "deepseek_web_search" }],
          // DeepSeek asks public-facing apps to turn on its safety check.
          safety_check: { level: "high" },
          max_tokens: 600,
          messages: [
            { role: "system", content: SYSTEM[out] },
            { role: "user", content: `${kind}: ${name}${alt ? ` (${alt})` : ""}` },
          ],
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new DeepSeekError(res.status, body.slice(0, 300) || res.statusText);
      }
      return readSearchReply(await res.json());
    },
  };
}
