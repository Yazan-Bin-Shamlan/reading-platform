import { describe, expect, it } from "vitest";
import { paragraphs, paraText, worthExplaining, type PageBlocks } from "@/lib/reader/paragraphs";

/** A page made of blocks; "# " starts a heading. */
function page(...lines: string[]): PageBlocks {
  const blocks: PageBlocks["blocks"] = [];
  let text = "";
  for (const line of lines) {
    const k = line.startsWith("# ") ? "h" : "p";
    const body = k === "h" ? line.slice(2) : line;
    if (text) text += "\n";
    blocks.push({ s: text.length, e: text.length + body.length, k });
    text += body;
  }
  return { text, blocks };
}
const read = (...pages: PageBlocks[]) =>
  paragraphs(0, pages.length - 1, new Map(pages.map((p, i) => [i, p]))).map((p) => `${p.kind}: ${paraText(p)}`);

describe("paragraphs", () => {
  it("puts a list number back with its point", () => {
    expect(read(page("3.", "Summarizing Benefits : Clearly summarizing.", "٤-", "النقطة الرابعة."))).toEqual([
      "p: 3. Summarizing Benefits : Clearly summarizing.",
      "p: ٤- النقطة الرابعة.",
    ]);
  });

  it("puts a point's title back with its text, across pages too", () => {
    expect(read(page("1."), page("# Investigating Customer Needs", ": Spending adequate time."))).toEqual([
      "p: 1. Investigating Customer Needs : Spending adequate time.",
    ]);
  });

  it("keeps real headings and separate paragraphs apart", () => {
    expect(read(page("It ended in 1984.", "# Findings", "Closing fails."))).toEqual(["p: It ended in 1984.", "h: Findings", "p: Closing fails."]);
  });

  it("joins a paragraph cut by a page break, but not past an empty page", () => {
    expect(read(page("The seller"), page("asks first."))).toEqual(["p: The seller asks first."]);
    expect(read(page("The seller"), page(), page("asks first."))).toEqual(["p: The seller", "empty: ", "p: asks first."]);
  });

  it("leaves out the printed book's page numbers", () => {
    expect(read(page("{6}", "He had always", "[Pg 7]"), page("intended to visit him."), page("{xxv}"))).toEqual([
      "p: He had always intended to visit him.",
      "empty: ",
    ]);
    // A reference number isn't one: it goes with its reference.
    expect(read(page("[12]", "Smith, 1984."))).toEqual(["p: [12] Smith, 1984."]);
  });

  it("keeps each piece's place in the page text", () => {
    const p = page("2.", "Checking for Concerns");
    const [para] = paragraphs(0, 0, new Map([[0, p]]));
    expect(para.segs.map((s) => p.text.slice(s.s, s.s + s.text.length))).toEqual(["2.", "Checking for Concerns"]);
    expect(para.segs.map((s) => s.mark)).toEqual([true, false]);
  });
});

it("offers an explanation only for paragraphs of some length", () => {
  const long = Array(20).fill("word").join(" ");
  const [a, b, c] = paragraphs(0, 0, new Map([[0, page("Yes, he said.", `# ${long}`, `${long}.`)]]));
  expect([a, b, c].map(worthExplaining)).toEqual([false, false, true]);
});
