import "server-only";
import type { SearchResult } from "@/lib/ai/prompts";
import { MAX_RESULTS, readResults } from "./tavily-results";

// Tavily Search API (docs checked 2026-12-12): a basic search costs one
// credit; the free plan has 1,000 credits a month and no card.
const ENDPOINT = "https://api.tavily.com/search";
const TIMEOUT_MS = 12_000;

/** A Tavily error with its HTTP status: 401 bad key, 429 too fast, 432/433 the month's credits used up. */
export class TavilyError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Sites left out of the search: Wikipedia and its mirrors, fan wikis, social media and document dumps. */
const EXCLUDED = [
  "wikipedia.org",
  "wikiwand.com",
  "wikiquote.org",
  "wikimedia.org",
  "wikidata.org",
  "fandom.com",
  "scribd.com",
  "facebook.com",
  "instagram.com",
  "tiktok.com",
  "x.com",
  "twitter.com",
  "pinterest.com",
  "quora.com",
  "reddit.com",
  "youtube.com",
];

/** Words that steer the search to the right kind of thing. */
const HINT: Record<string, string> = { person: "biography", place: "place", org: "organization", event: "historical event" };

export const tavilyConfigured = () => Boolean(process.env.TAVILY_API_KEY?.trim());

/** Web pages about a named person, place, organisation or event. */
export async function searchWeb(name: string, kind: string, alt?: string): Promise<SearchResult[]> {
  const key = process.env.TAVILY_API_KEY?.trim();
  if (!key) throw new TavilyError(401, "TAVILY_API_KEY isn't set");
  const query = [name, alt && alt !== name ? alt : "", HINT[kind] ?? ""].filter(Boolean).join(" ");
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ query, search_depth: "basic", topic: "general", max_results: MAX_RESULTS, chunks_per_source: 2, exclude_domains: EXCLUDED }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new TavilyError(res.status, body.slice(0, 300) || res.statusText);
  }
  return readResults(await res.json());
}
