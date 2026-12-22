/** One page's text and its blocks (characters [s, e), paragraph or heading). */
export type PageBlocks = { text: string; blocks: { s: number; e: number; k: "p" | "h" }[] };
export type Seg = { page: number; s: number; text: string; mark: boolean };
export type Para = { key: string; kind: "p" | "h" | "empty" | "loading"; segs: Seg[] };

const TERMINAL = /[.!?؟…:;"”»)\]'’؛]$/;
/** A list number or bullet the PDF set on its own line: "3.", "(2)", "٤-", "•". */
const LONE_MARKER = /^\s*(?:[([]?[\d٠-٩]{1,3}\s*[.)\]-]|[•●▪◦‣*–—-])\s*$/;
/** The printed book's page number on its own, as in Gutenberg's books: "{6}", "{xxv}", "[Pg 12]". */
const PRINTED_PAGE = /^\s*(?:\{\s*(?:\d{1,4}|[ivxlc]+)\s*\}|\[\s*pg?\.?\s*(?:\d{1,4}|[ivxlc]+)\s*\])\s*$/i;
/** Text that can't start a paragraph: ": Actively addressing…" after "Checking for Concerns". */
const CARRIES_ON = /^\s*[:،,;؛]/;

/**
 * Paragraphs for pages [lo, hi]. Joins one that runs on across a page break,
 * and the pieces PDFs split a list item into (its number, its title, its text).
 */
export function paragraphs(lo: number, hi: number, pages: ReadonlyMap<number, PageBlocks>): Para[] {
  const out: Para[] = [];
  for (let p = lo; p <= hi; p++) {
    const data = pages.get(p);
    const mark: Seg = { page: p, s: 0, text: "", mark: true };
    if (!data) {
      out.push({ key: `l${p}`, kind: "loading", segs: [mark] });
      continue;
    }
    const blocks = data.blocks.filter((b) => !PRINTED_PAGE.test(data.text.slice(b.s, b.e)));
    if (!blocks.length) {
      out.push({ key: `e${p}`, kind: "empty", segs: [mark] });
      continue;
    }
    blocks.forEach((b, j) => {
      const seg: Seg = { page: p, s: b.s, text: data.text.slice(b.s, b.e), mark: j === 0 };
      const prev = out.at(-1);
      const last = prev && (prev.kind === "p" || prev.kind === "h") ? prev.segs.at(-1)!.text.trimEnd() : null;
      const continues =
        last !== null &&
        (LONE_MARKER.test(last) ||
          CARRIES_ON.test(seg.text) ||
          (j === 0 && b.k === "p" && prev!.kind === "p" && !TERMINAL.test(last)));
      if (continues) {
        prev!.segs.push(seg);
        prev!.kind = "p";
      } else out.push({ key: `${p}-${j}`, kind: b.k, segs: [seg] });
    });
  }
  return out;
}

/** The words of a paragraph, as sent for a simple explanation. */
export const paraText = (para: Para) =>
  para.segs
    .map((s) => s.text.trim())
    .filter(Boolean)
    .join(" ");

/** Whether a paragraph is long enough to be worth explaining (not a caption or a line of dialogue). */
export const worthExplaining = (para: Para) => para.kind === "p" && paraText(para).split(/\s+/).length >= 20;
