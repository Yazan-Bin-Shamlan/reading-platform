import { NextResponse, type NextRequest } from "next/server";
import { isImageHost } from "@/lib/sources/covers";
import { USER_AGENT } from "@/lib/sources/http";

const TIMEOUT_MS = 8000;
const MAX_BYTES = 2 * 1024 * 1024;
/** Covers don't change: a year in browsers and on Vercel's CDN, so each is fetched once. */
const CACHE = "public, max-age=31536000, s-maxage=31536000, immutable";

/**
 * A cover image from one of the open-library hosts (lib/sources/covers.ts),
 * passed through so Vercel's CDN serves it from near the reader next time.
 * Only those hosts, only images, at most 2 MB.
 */
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("u") ?? "";
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (url.protocol !== "https:" || !isImageHost(url.hostname)) return new NextResponse(null, { status: 400 });

  const res = await fetch(url, {
    headers: { "user-agent": USER_AGENT, accept: "image/*" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    redirect: "follow",
  }).catch(() => null);
  const type = res?.headers.get("content-type") ?? "";
  // The final address after redirects must still be one of ours (archive.org sends you to a storage node).
  if (!res?.ok || !type.startsWith("image/") || !isImageHost(new URL(res.url).hostname)) {
    return new NextResponse(null, { status: 502, headers: { "cache-control": "public, s-maxage=600" } });
  }
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength > MAX_BYTES) return new NextResponse(null, { status: 502 });
  return new NextResponse(bytes, { headers: { "content-type": type, "cache-control": CACHE } });
}
