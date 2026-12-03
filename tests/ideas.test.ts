import { describe, expect, it } from "vitest";
import { locateQuote, placeIdeas, sectionText } from "@/lib/assist/ideas";
import { sectionOf } from "@/lib/reader/chapters";

const toc = [
  { title: "One", page: 0 },
  { title: "Two", page: 10 },
  { title: "Three", page: 15 },
  { title: "Long", page: 20 },
];

describe("sections", () => {
  it("is the contents entry the page belongs to", () => {
    expect(sectionOf(toc, 12, 100)).toEqual({ from: 10, to: 15, title: "Two" });
    expect(sectionOf(toc, 0, 100)).toEqual({ from: 0, to: 10, title: "One" });
  });

  it("splits a long chapter, or a book without contents, into stable 20-page blocks", () => {
    expect(sectionOf(toc, 45, 100)).toEqual({ from: 40, to: 60, title: "Long" });
    expect(sectionOf(toc, 59, 100)).toEqual({ from: 40, to: 60, title: "Long" });
    expect(sectionOf([], 7, 12)).toEqual({ from: 0, to: 12, title: null });
    expect(sectionOf([], 25, 100)).toEqual({ from: 20, to: 40, title: null });
  });
});

const pages = [
  { i: 3, text: "Good habits compound. Small daily choices, repeated, decide where you end up." },
  { i: 4, text: "وقال الحكيم: إنّ العِلمَ في الصِّغَر كالنقش على الحجر." },
];

describe("examples from the book", () => {
  it("finds a quote despite case, quotes and diacritics", () => {
    expect(locateQuote(pages, "“small daily choices, repeated”", 4)).toEqual({ page: 3, start: 22, end: 51 });
    const ar = locateQuote(pages, "إن العلم في الصغر كالنقش على الحجر", 5);
    expect(ar?.page).toBe(4);
    expect(pages[1].text.slice(ar!.start, ar!.end)).toBe("إنّ العِلمَ في الصِّغَر كالنقش على الحجر");
  });

  it("drops an example that isn't in the book", () => {
    const placed = placeIdeas(
      {
        summary: "s",
        ideas: [
          { title: "Real", benefit: "b", example: "Small daily choices, repeated", page: 4 },
          { title: "Invented", benefit: "b", example: "Success is a journey, not a destination", page: 4 },
        ],
        questions: [],
      },
      pages,
    );
    expect(placed.ideas[0].at?.page).toBe(3);
    expect(placed.ideas[1]).toMatchObject({ example: "", at: null });
  });

  it("marks pages as readers number them", () => {
    expect(sectionText(pages)).toMatch(/^\[p\.4\]\nGood habits/);
  });
});
