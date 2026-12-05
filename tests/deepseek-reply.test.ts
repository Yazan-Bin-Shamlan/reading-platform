import { describe, expect, it } from "vitest";
import { readSearchReply } from "@/lib/ai/deepseek-reply";

// Shaped like the web-tools guide's Chat Completions reply (api-docs.deepseek.com/guides/web_tools/).
const reply = (message: object, finish_reason = "stop") => ({ choices: [{ index: 0, finish_reason, message: { role: "assistant", ...message } }] });

describe("readSearchReply", () => {
  it("returns the text and the cited sources, without duplicates", () => {
    const r = readSearchReply(
      reply({
        content: "**Ibn Khaldun** (1332–1406) was a historian from Tunis.",
        annotations: [
          { type: "url_citation", url_citation: { url: "https://www.britannica.com/biography/Ibn-Khaldun", title: "Ibn Khaldun | Britannica", start_index: 0, end_index: 10 } },
          { type: "url_citation", url_citation: { url: "https://www.britannica.com/biography/Ibn-Khaldun", title: "dup", start_index: 11, end_index: 20 } },
          { type: "url_citation", url_citation: { url: "https://example.org/x", title: "https://example.org/x" } },
          { type: "url_citation", url_citation: { url: "javascript:alert(1)", title: "bad" } },
        ],
        server_tool_calls: [{ index: 0, calls: [{ sources: [{ url: "https://other.example/", title: "Other" }] }] }],
      }),
    );
    expect(r).toEqual({
      text: "Ibn Khaldun (1332–1406) was a historian from Tunis.",
      sources: [
        { url: "https://www.britannica.com/biography/Ibn-Khaldun", title: "Ibn Khaldun | Britannica" },
        { url: "https://example.org/x", title: "example.org" },
      ],
    });
  });

  it("falls back to what the search found when nothing is cited", () => {
    const r = readSearchReply(
      reply({
        content: "قرطبة مدينة في إسبانيا.",
        server_tool_calls: [{ index: 0, calls: [{ id: "c1", sources: [{ url: "https://www.example.es/cordoba", title: "", site_name: "Example" }] }] }],
      }),
    );
    expect(r?.sources).toEqual([{ url: "https://www.example.es/cordoba", title: "Example" }]);
  });

  it("is null when the model couldn't identify the name", () => {
    expect(readSearchReply(reply({ content: "NOT_FOUND" }))).toBeNull();
  });

  it("throws on a blank or filtered answer, so the next source is tried", () => {
    expect(() => readSearchReply(reply({ content: "   " }))).toThrow();
    expect(() => readSearchReply(reply({ content: "Something" }, "content_filter"))).toThrow();
    expect(() => readSearchReply({})).toThrow();
  });
});
