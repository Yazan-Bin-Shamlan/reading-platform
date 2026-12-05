/**
 * Reading a DeepSeek Chat Completions reply that used its web search tool
 * (https://api-docs.deepseek.com/guides/web_tools/, checked 2026-12-06): the
 * answer is in `message.content`, the sources it cited in `message.annotations`
 * (url_citation), and everything it found in `message.server_tool_calls`.
 */

export type SearchedEntity = {
  text: string;
  sources: { title: string; url: string }[];
};

type Source = { url?: unknown; title?: unknown; site_name?: unknown };
type Reply = {
  choices?: {
    finish_reason?: string;
    message?: {
      content?: unknown;
      annotations?: { type?: string; url_citation?: Source }[];
      server_tool_calls?: { calls?: { sources?: Source[] }[] }[];
    };
  }[];
};

const MAX_SOURCES = 5;

const isWebUrl = (u: unknown): u is string => {
  if (typeof u !== "string") return false;
  try {
    const { protocol } = new URL(u);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
};

const host = (u: string) => new URL(u).hostname.replace(/^www\./, "");

/** A readable label: the page title, else the site's name, else its address. */
function label(s: Source, url: string) {
  for (const v of [s.title, s.site_name]) if (typeof v === "string" && v.trim() && v.trim() !== url) return v.trim().slice(0, 120);
  return host(url);
}

/**
 * The introduction and its sources (cited ones first), null when the model
 * said it couldn't identify the name. Throws on an empty or cut-off answer
 * (the docs warn the content can come back blank), so the caller can fall back.
 */
export function readSearchReply(reply: unknown): SearchedEntity | null {
  const choice = (reply as Reply)?.choices?.[0];
  const msg = choice?.message;
  const raw = typeof msg?.content === "string" ? msg.content : "";
  // Plain prose is asked for; drop any Markdown emphasis or headings it adds anyway.
  const text = raw.replace(/\*\*|__|^#+\s*/gm, "").trim();
  if (!text) throw new Error("DeepSeek returned an empty answer");
  if (/NOT_FOUND/.test(text)) return null;
  if (choice?.finish_reason === "content_filter") throw new Error("DeepSeek filtered the answer");

  const seen = new Set<string>();
  const sources: SearchedEntity["sources"] = [];
  const add = (s: Source | undefined) => {
    if (!s || !isWebUrl(s.url) || seen.has(s.url) || sources.length >= MAX_SOURCES) return;
    seen.add(s.url);
    sources.push({ url: s.url, title: label(s, s.url) });
  };
  for (const a of msg?.annotations ?? []) if (a?.type === "url_citation") add(a.url_citation);
  // Nothing cited in the text: show what the search found.
  if (sources.length === 0) for (const step of msg?.server_tool_calls ?? []) for (const call of step?.calls ?? []) for (const s of call?.sources ?? []) add(s);
  return { text, sources };
}
