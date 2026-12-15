import { describe, expect, it } from "vitest";
import { cleanInterests, interestIds, isInterest } from "@/lib/interests";
import { acoFilter, archiveFilter, CATEGORIES } from "@/lib/sources/categories";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

describe("interests", () => {
  it("keeps known interests once, in the list's order", () => {
    expect(cleanInterests(["business", "nope", "novels", "business"])).toEqual(["novels", "business"]);
    expect(isInterest("history")).toBe(true);
    expect(isInterest("cooking")).toBe(false);
  });

  it("has a label in both languages and books in every source for each interest", () => {
    for (const id of interestIds) {
      expect(ar.interests.items[id]).toBeTruthy();
      expect(en.interests.items[id]).toBeTruthy();
      const c = CATEGORIES[id];
      expect(c.featured.length).toBeGreaterThan(2);
      expect(c.gutenberg.length).toBeGreaterThan(0);
      expect(c.aco.length).toBeGreaterThan(0);
      expect(c.archive.length).toBeGreaterThan(0);
      for (const re of c.doab ?? []) expect(() => new RegExp(re)).not.toThrow();
    }
  });

  it("builds the live sources' subject filters", () => {
    expect(acoFilter("poetry")).toBe("(sm_subject_label:*poetry* OR sm_subject_label:*Poetry* OR sm_subject_label:*Arabic?literature*)");
    expect(archiveFilter("philosophy")).toBe("subject:(philosophy OR ethics OR logic)");
  });
});
