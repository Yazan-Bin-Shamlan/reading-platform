import { describe, expect, it } from "vitest";
import { readResults } from "@/lib/search/tavily-results";

describe("readResults", () => {
  it("keeps web results with text, trimmed, at most five", () => {
    const r = readResults({
      query: "Ibn Khaldun biography",
      results: [
        { title: " Ibn Khaldun | Britannica ", url: "https://www.britannica.com/biography/Ibn-Khaldun", content: "Ibn Khaldun,\n  historian (1332–1406).", score: 0.9 },
        { title: "", url: "https://www.example.org/x", content: "Text", score: 0.8 },
        { title: "No text", url: "https://example.com/empty", content: "  " },
        { title: "Bad", url: "javascript:alert(1)", content: "x" },
        { title: "Bad URL", url: "not a url", content: "x" },
        ...Array.from({ length: 6 }, (_, i) => ({ title: `T${i}`, url: `https://e${i}.example/`, content: "c" })),
      ],
    });
    expect(r).toHaveLength(5);
    expect(r[0]).toEqual({ title: "Ibn Khaldun | Britannica", url: "https://www.britannica.com/biography/Ibn-Khaldun", content: "Ibn Khaldun, historian (1332–1406)." });
    expect(r[1].title).toBe("example.org");
  });

  it("is empty for an unexpected reply", () => {
    expect(readResults({})).toEqual([]);
    expect(readResults(null)).toEqual([]);
  });
});
