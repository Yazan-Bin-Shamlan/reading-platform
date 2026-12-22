import { describe, expect, it } from "vitest";
import { acoListUrl, isAcoLoaded, readAcoCursor } from "@/lib/sources/aco";
import { acoPatterns } from "@/lib/sources/categories";
import { isLaterVolume, searchable, searchTextOf, withoutVolume } from "@/lib/sources/search-text";

describe("searchable", () => {
  it("ignores what readers don't type in Arabic", () => {
    expect(searchable("ديوان أبي تمّام")).toBe(searchable("ديوان ابي تمام"));
    expect(searchable("المرأة في الجاهليّة")).toBe(searchable("المراه في الجاهليه"));
    expect(searchable("علم النفس،")).toBe("علم النفس");
    expect(searchable("الشيخ و البحر")).toBe(searchable("الشيخ والبحر"));
  });

  it("finds a transliterated title typed plainly", () => {
    expect(searchable("Dīwān Ḥātim al-Ṭāʼī")).toBe("diwan hatim al tai");
    expect(searchable("Majmū‘at khuṭab")).toBe("majmuat khutab");
  });

  it("is empty for punctuation alone", () => expect(searchable(" ؟! ")).toBe(""));

  it("puts the title first, then the authors and subjects", () => {
    expect(searchTextOf({ title: "الشيخ و البحر", altTitle: null, authors: ["همنغواي، ارنست"], subjects: ["Fishers -- Cuba"] })).toBe(
      "الشيخ والبحر همنغواي ارنست fishers cuba",
    );
  });
});

it("treats a book's volumes as one book", () => {
  expect(withoutVolume("ملوك العرب، أو، رحلة في البلاد العربية : v.2")).toBe("ملوك العرب، أو، رحلة في البلاد العربية");
  expect(withoutVolume("علم الأخلاق، إلى نيقوماخوس v.1")).toBe("علم الأخلاق، إلى نيقوماخوس");
  expect(withoutVolume("العراق الجديد")).toBe("العراق الجديد");
  expect(["رسائل بن سينا : v.2", "الجياة ؛ v.4", "رسائل بن سينا : v.1", "العراق الجديد"].map(isLaterVolume)).toEqual([true, true, false, false]);
});

it("turns ACO's Solr patterns into SQL ones", () => {
  expect(acoPatterns("religion")).toEqual(expect.arrayContaining(["Islam", "Islam --%", "%Koran%", "%Islamic law%"]));
});

describe("the catalog cursor", () => {
  it("counts the catalog as loaded only after a full pass, and still while refreshing it", () => {
    expect(isAcoLoaded(null)).toBe(false);
    expect(isAcoLoaded('{"start":400,"completedAt":null}')).toBe(false);
    expect(isAcoLoaded('{"start":400,"completedAt":"2026-12-22T00:00:00.000Z"}')).toBe(true);
    expect(readAcoCursor(null)).toEqual({ start: 0, completedAt: null });
  });

  it("asks for one stretch of the collection", () => {
    const p = new URL(acoListUrl(400, 200)).searchParams;
    expect([p.get("start"), p.get("rows"), p.get("fq")]).toEqual(["400", "200", "sm_collection_code:aco"]);
  });
});
