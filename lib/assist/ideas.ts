import type { KeyIdeas } from "@/lib/ai/schemas";
import { fold } from "@/lib/text/search";

/** About 15k tokens: a chapter, or an even share of each page of a long one. */
const BUDGET = 60_000;

/** The section's text with [p.N] markers (1-based, as readers see them), trimmed evenly to the budget. */
export function sectionText(pages: { i: number; text: string }[]): string {
  const total = pages.reduce((n, p) => n + p.text.length, 0);
  const share = total > BUDGET ? Math.floor(BUDGET / pages.length) : Infinity;
  return pages
    .filter((p) => p.text.trim())
    .map((p) => `[p.${p.i + 1}]\n${p.text.length > share ? `${p.text.slice(0, share)}…` : p.text}`)
    .join("\n\n");
}

export type PlacedIdea = Omit<KeyIdeas["ideas"][number], "page"> & {
  /** Where the example is in the book, so the reader can jump there. Null when there's no example. */
  at: { page: number; start: number; end: number } | null;
};
export type PlacedIdeas = Omit<KeyIdeas, "ideas"> & { ideas: PlacedIdea[] };

/** Where `quote` is in the pages (ignoring case, diacritics and letter shapes), its page tried first. */
export function locateQuote(pages: { i: number; text: string }[], quote: string, hintPage?: number | null) {
  const q = fold(quote.replace(/^["“”«»'‘’]+|["“”«»'‘’.…]+$/g, "")).text.trim();
  if (q.length < 8) return null;
  const order = [...pages].sort((a, b) => Number(b.i === hintPage) - Number(a.i === hintPage));
  // The whole quote, or failing that its opening (the model may trim the end).
  for (const needle of [q, q.slice(0, 60)]) {
    if (needle.length < 8) continue;
    for (const p of order) {
      const f = fold(p.text);
      const k = f.text.indexOf(needle);
      if (k >= 0) return { page: p.i, start: f.index[k], end: f.index[k + needle.length - 1] + 1 };
    }
  }
  return null;
}

/**
 * Checks every example against the book: one that can't be found there is
 * dropped (the model must quote, not invent), and the rest get their place.
 */
export function placeIdeas(raw: KeyIdeas, pages: { i: number; text: string }[]): PlacedIdeas {
  return {
    ...raw,
    ideas: raw.ideas.map(({ page, ...idea }) => {
      const at = idea.example ? locateQuote(pages, idea.example, page != null ? page - 1 : null) : null;
      return { ...idea, example: at ? idea.example : "", at };
    }),
  };
}
