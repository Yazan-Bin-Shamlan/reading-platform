import { describe, expect, it } from "vitest";
import { hasMarks, stripMarks, toOriginal, toShown } from "@/lib/text/tashkeel";

const text = "كَتَبَ الطّالِبُ"; // "كتب الطالب" with harakat and a shadda

describe("tashkeel", () => {
  it("strips the marks and leaves the letters", () => {
    expect(stripMarks(text)).toBe("كتب الطالب");
    expect(hasMarks(text)).toBe(true);
    expect(hasMarks("كتب")).toBe(false);
    expect(stripMarks("Reading 123")).toBe("Reading 123");
  });

  it("maps positions both ways around the hidden marks", () => {
    const shown = stripMarks(text);
    // The start of each shown word lands on the same word in the original.
    const word2 = shown.indexOf("الطالب");
    expect(toOriginal(text, word2)).toBe(text.indexOf("الطّالِبُ"));
    expect(toShown(text, text.indexOf("الطّالِبُ"))).toBe(word2);
    // The end takes the last letter's marks with it.
    expect(toOriginal(text, 3)).toBe(text.indexOf(" "));
    expect(toOriginal(text, shown.length)).toBe(text.length);
    expect(toShown(text, text.length)).toBe(shown.length);
  });

  it("is the identity on text without marks", () => {
    const plain = "plain text";
    for (const i of [0, 3, plain.length]) {
      expect(toShown(plain, i)).toBe(i);
      expect(toOriginal(plain, i)).toBe(i);
    }
  });
});
