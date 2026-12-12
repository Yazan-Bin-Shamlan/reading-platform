import "server-only";
import { isLocalMode } from "@/lib/mode";
import type { DocLang, SearchResult } from "./prompts";
import type { EntityIntro, KeyIdeas, SourcedIntro, MoreExplanation, ParagraphExplanation, RawTerm } from "./schemas";

/** Which model a call uses: fast for page analysis and lookups, smart for longer explanations, speech for reading aloud. */
export type Tier = "fast" | "smart" | "speech";

/**
 * Every AI call goes through this interface, so another provider can be
 * dropped in by setting AI_PROVIDER. Implementations return raw model output
 * already validated against the schemas; quota and caching live outside.
 */
export interface AiProvider {
  name: string;
  model(tier: Tier): string;
  analyzePage(lang: DocLang, paragraphs: string[]): Promise<RawTerm[]>;
  explainTerm(lang: DocLang, text: string, context: string): Promise<RawTerm | null>;
  explainMore(lang: DocLang, text: string, context: string): Promise<MoreExplanation>;
  explainParagraph(lang: DocLang, text: string): Promise<ParagraphExplanation>;
  /** The useful ideas of a chapter, written in `out`; `text` has [p.N] page markers. */
  keyIdeas(out: DocLang, title: string | null, text: string): Promise<KeyIdeas>;
  /** Who or what a name is, from the model's own knowledge, written in `out`. */
  describeEntity(out: DocLang, name: string, kind: string, alt?: string): Promise<EntityIntro>;
  /** The same, written only from web search results; `sources` are the 1-based numbers of the results used. */
  introFromResults(out: DocLang, name: string, kind: string, alt: string | undefined, results: SearchResult[]): Promise<SourcedIntro>;
  /**
   * A short introduction to a person, place, organisation or event, written
   * from a Google Search (Gemini's grounding), with its sources and Google's
   * search suggestions. Null when it can't be identified. Optional.
   */
  searchEntity?(out: DocLang, name: string, kind: string, alt?: string): Promise<GroundedEntity | null>;
  /** Reads `text` aloud in one of lib/ai/voices.ts's voices: WAV audio. Optional; without it, devices use their own voices. */
  speak?(text: string, voice: string): Promise<Uint8Array>;
}

/**
 * Google's terms for grounded results: show the text as it came, with its
 * search suggestions, only to the reader who asked.
 */
export type GroundedEntity = {
  text: string;
  sources: { title: string; url: string }[];
  /** Google's search-suggestion chips (HTML and CSS), shown as they are. */
  suggestions: string | null;
};

export { AiQuotaError } from "./limits";

let cached: AiProvider | null | undefined;

/**
 * The configured provider, or null when Smart Assist isn't set up. Local
 * development without a key uses a labelled demo provider so the feature can
 * be tried and tested end to end.
 */
export async function getProvider(): Promise<AiProvider | null> {
  if (cached !== undefined) return cached;
  let provider: AiProvider | null = null;
  const name = process.env.AI_PROVIDER || "gemini";
  const key = process.env.GEMINI_API_KEY;
  if (name === "gemini" && key) {
    const { createGemini } = await import("./gemini");
    provider = createGemini(key);
  } else if (isLocalMode && (name === "demo" || !key)) {
    const { createDemo } = await import("./demo");
    provider = createDemo();
  }
  cached = provider;
  return provider;
}
