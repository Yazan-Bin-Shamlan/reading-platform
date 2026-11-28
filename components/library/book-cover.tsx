"use client";

import { useEffect, useRef, useState } from "react";
import { coverSource } from "@/lib/sources/covers";
import { cn } from "@/lib/utils";
import { CoverArt } from "./cover-art";

/**
 * Cover image over a drawn cover (CoverArt), which shows while the image
 * loads and stays when there's none. When the source's image fails, the
 * backup (an Open Library cover) is tried next. Open-library images come
 * through /api/img, cached near the reader (coverSource).
 */
export function BookCover({
  title,
  coverUrl,
  backupUrl,
  className,
  sizes = "small",
  priority = false,
  kind,
  byline,
  label,
}: {
  title: string;
  coverUrl: string | null;
  /** From backupCoverUrl (lib/sources/covers.ts). */
  backupUrl?: string | null;
  className?: string;
  sizes?: "small" | "large";
  /** On screen when the page opens: load it first instead of lazily. */
  priority?: boolean;
  /** For the drawn cover shown while loading or when there's no picture. */
  kind?: "book" | "paper";
  byline?: string;
  label?: string;
}) {
  const urls = [coverSource(coverUrl), backupUrl && (sizes === "large" ? `${backupUrl}&size=L` : backupUrl)].filter((u): u is string => Boolean(u));
  const [tried, setTried] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const src = urls[tried];
  const img = useRef<HTMLImageElement>(null);
  // An image that loaded or failed before hydration fires no event.
  useEffect(() => {
    const el = img.current;
    if (!el?.complete) return;
    if (el.naturalWidth === 0) setTried(1);
    else setLoaded(true);
  }, []);
  return (
    <div className={cn("relative aspect-[3/4] overflow-hidden rounded-lg bg-muted shadow-sm ring-1 ring-foreground/5", className)}>
      <div aria-hidden={Boolean(src && loaded)} className="size-full">
        <CoverArt title={title} kind={kind} byline={byline} label={label} large={sizes === "large"} />
      </div>
      {src && (
        // eslint-disable-next-line @next/next/no-img-element -- storage links and open-library images, cached by /api/img
        <img
          key={src}
          ref={img}
          src={src}
          alt=""
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => {
            setLoaded(false);
            setTried((n) => n + 1);
          }}
          className={cn("absolute inset-0 size-full object-cover object-top transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0")}
        />
      )}
    </div>
  );
}
