import { describe, expect, it } from "vitest";
import { fromPgRow, isPublicDomainRdf, parseCsv, readPgCatalog } from "@/lib/sources/gutenberg-catalog";

const HEADER = "Text#,Type,Issued,Title,Language,Authors,Subjects,LoCC,Bookshelves";

describe("parseCsv", () => {
  it("keeps commas, doubled quotes and newlines inside quoted fields", () => {
    expect(parseCsv('a,"b, c","say ""hi""","two\nlines"\r\nd,e,,f\n')).toEqual([
      ["a", "b, c", 'say "hi"', "two\nlines"],
      ["d", "e", "", "f"],
    ]);
  });
});

describe("fromPgRow", () => {
  const row = (over: Record<string, string>) => ({
    "Text#": "2600",
    Type: "Text",
    Title: "War and Peace",
    Language: "en",
    Authors: "Tolstoy, Leo, graf, 1828-1910; Maude, Louise, 1855-1939 [Translator]",
    Subjects: "Napoleonic Wars, 1800-1815 -- Campaigns -- Russia -- Fiction; Historical fiction",
    Bookshelves: "Best Books Ever Listings; Category: Novels; Category: Historical Novels",
    ...over,
  });

  it("maps a book, its authors (not translators), subjects and links", () => {
    const r = fromPgRow(row({}))!;
    expect(r.title).toBe("War and Peace");
    expect(r.authors).toEqual(["Leo Tolstoy"]);
    expect(r.subjects).toEqual(["Novels", "Historical Novels", "Napoleonic Wars, 1800-1815", "Historical fiction"]);
    expect(r.htmlUrl).toBe("https://www.gutenberg.org/cache/epub/2600/pg2600-images.html");
    expect(r.sourceUrl).toBe("https://www.gutenberg.org/ebooks/2600");
    expect(r.popularity).toBe(5);
  });

  it("joins a two-line title and takes a book's first language", () => {
    const r = fromPgRow(row({ Title: "The Bill of Rights\nThe Ten Amendments", Language: "en; fr" }))!;
    expect(r.title).toBe("The Bill of Rights: The Ten Amendments");
    expect(r.language).toBe("en");
  });

  it("skips sound recordings and other languages", () => {
    expect(fromPgRow(row({ Type: "Sound" }))).toBeNull();
    expect(fromPgRow(row({ Language: "fr" }))).toBeNull();
  });

  it("reads a whole file and rejects one in another format", () => {
    const csv = `${HEADER}\n2600,Text,2001-07-01,"War and Peace",en,"Tolstoy, Leo",,PG,"Category: Novels"\n9,Sound,2001,x,en,,,,\n`;
    expect(readPgCatalog(csv).map((r) => r.sourceId)).toEqual(["2600"]);
    expect(() => readPgCatalog("id,title\n1,x")).toThrow();
  });
});

it("tells public-domain books from copyrighted ones", () => {
  expect(isPublicDomainRdf("<dcterms:rights>Public domain in the USA.</dcterms:rights>")).toBe(true);
  expect(isPublicDomainRdf("<dcterms:rights>Copyrighted. Read the copyright notice inside this book for details.</dcterms:rights>")).toBe(false);
});
