"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Lightbulb, Loader2, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Fragment, memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { ExplainLang } from "@/lib/assist/filter";
import { usePageText } from "@/hooks/use-page-text";
import { marginPx, readingFont, type ReaderPrefs } from "@/lib/reader/prefs";
import { paragraphs, paraText, worthExplaining } from "@/lib/reader/paragraphs";
import { stripMarks, toOriginal, toShown } from "@/lib/text/tashkeel";
import { isProgrammaticScroll, scrollWindowTo, TOP_INSET } from "@/lib/reader/scroll";
import { cn } from "@/lib/utils";
import { SimpleExplanation } from "./simple-explanation";
import type { Anchor, ViewProps } from "./types";

const BEFORE = 1;
const AFTER = 4;
const GROW = 4;
const MAX_MOUNTED = 24;

type Props = ViewProps & {
  pageCount: number;
  prefs: ReaderPrefs;
  lang: "ar" | "en" | null;
  direction: "rtl" | "ltr" | "mixed" | null;
  /** What helps understanding: explanations under paragraphs, and a chapter's idea before it. Null when Smart Assist is off. */
  help: { explainLang: ExplainLang; startsPart: (page: number) => boolean; onIdea: (page: number) => void } | null;
};

/** Reading mode: the document's text, reflowed and typeset with the reader's settings. */
export const ReflowView = memo(function ReflowView({ docId, pageCount, prefs, lang, direction, help, initial, ref, onPosition, onRendered }: Props) {
  const t = useTranslations("reader");
  const qc = useQueryClient();
  const n = Math.max(1, pageCount);
  const clamp = (p: number) => Math.min(n - 1, Math.max(0, p));

  const startPage = clamp(initial?.page ?? 0);
  const [win, setWin] = useState({ lo: clamp(startPage - BEFORE), hi: clamp(startPage + AFTER) });
  const { pages, pending, failed } = usePageText(docId, win.lo, win.hi);
  const paras = useMemo(() => paragraphs(win.lo, win.hi, pages), [win, pages]);

  const root = useRef<HTMLDivElement>(null);
  const winRef = useRef(win);
  const pagesRef = useRef(pages);
  const anchor = useRef<Anchor>(initial ?? { page: 0, offset: 0 });
  const textTarget = useRef<{ page: number; start: number } | null>(null);
  const onPositionRef = useRef(onPosition);
  useLayoutEffect(() => {
    winRef.current = win;
    pagesRef.current = pages;
    onPositionRef.current = onPosition;
  });

  // ── Geometry: each page starts at its marker; pages run marker to marker ─
  const markerTop = (p: number) => {
    const el = root.current?.querySelector<HTMLElement>(`[data-page-mark="${p}"]`);
    return el ? el.getBoundingClientRect().top + window.scrollY : null;
  };
  const pageBox = (p: number) => {
    const top = markerTop(p);
    if (top === null) return null;
    const next = markerTop(p + 1) ?? (root.current ? root.current.getBoundingClientRect().bottom + window.scrollY : top);
    return { top, height: Math.max(1, next - top) };
  };

  /** Puts the anchored spot back under the toolbar after anything above it changed size. */
  const restore = useCallback(() => {
    const box = pageBox(anchor.current.page);
    if (!box) return;
    const y = box.top + anchor.current.offset * box.height - TOP_INSET;
    if (Math.abs(window.scrollY - y) > 1) scrollWindowTo(y);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reads refs and the DOM only
  }, []);

  const scrollToText = (page: number, start: number) => {
    const r = rangesOn(page, start, start + 1)[0];
    if (!r) return false;
    const rect = r.getBoundingClientRect();
    scrollWindowTo(window.scrollY + rect.top - TOP_INSET - (window.innerHeight - TOP_INSET) * 0.3);
    return true;
  };

  // After the window, text or typography changes, keep the reader's place.
  useLayoutEffect(() => {
    const target = textTarget.current;
    if (target && pages.has(target.page) && scrollToText(target.page, target.start)) textTarget.current = null;
    else restore();
    onRendered();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-anchor whenever layout inputs change
  }, [win, pages, prefs, restore, onRendered]);

  // Opening an explanation makes its page taller: the text on screen stays put,
  // and the place is measured again. One above the screen pushes the text back up.
  const [explained, setExplained] = useState<ReadonlySet<string>>(new Set());
  const helpHeights = useRef(new Map<Element, number>());
  const trackRef = useRef<() => void>(() => {});
  const keepPlace = useCallback(() => {
    const seen = new Map<Element, number>();
    let changed = false;
    let above = 0;
    root.current?.querySelectorAll("[data-explain]").forEach((el) => {
      const { top, height } = el.getBoundingClientRect();
      const before = helpHeights.current.get(el);
      seen.set(el, height);
      if (before === undefined || Math.abs(before - height) < 1) return;
      changed = true;
      if (top + before < TOP_INSET) above += height - before;
    });
    helpHeights.current = seen;
    if (!changed) return false;
    if (above) scrollWindowTo(window.scrollY + above);
    trackRef.current();
    return true;
  }, []);

  // Web fonts arriving late also reflow the text.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (!keepPlace() && !isProgrammaticScroll()) restore();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [restore, keepPlace]);

  // ── Scroll: track the place, load more text near the edges ─────────
  useEffect(() => {
    let frame = 0;
    const update = (measured = false) => {
      frame = 0;
      const el = root.current;
      if (!el) return;
      const { lo, hi } = winRef.current;
      const y = window.scrollY + TOP_INSET;
      let page = lo;
      for (let p = lo; p <= hi; p++) {
        const top = markerTop(p);
        if (top !== null && top <= y + 1) page = p;
      }
      const box = pageBox(page);
      const offset = box ? Math.min(1, Math.max(0, (y - box.top) / box.height)) : 0;
      if (measured || !isProgrammaticScroll()) anchor.current = { page, offset };
      const atEnd = hi === n - 1 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      onPositionRef.current({
        pageIndex: page,
        offset: Math.round(offset * 1000) / 1000,
        percent: atEnd ? 1 : Math.min(1, (page + offset) / n),
        current: page,
      });

      // Grow the window toward whichever edge is near; trim the far side.
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const loaded = pagesRef.current;
      let next = { lo, hi };
      if (rect.bottom - vh < vh * 1.5 && hi < n - 1 && loaded.has(hi)) next = { lo, hi: Math.min(n - 1, hi + GROW) };
      else if (rect.top > -vh && lo > 0 && loaded.has(lo)) next = { lo: Math.max(0, lo - GROW), hi };
      if (next.hi - next.lo + 1 > MAX_MOUNTED) {
        if (page - next.lo > next.hi - page) next.lo = next.hi - MAX_MOUNTED + 1;
        else next.hi = next.lo + MAX_MOUNTED - 1;
      }
      if (next.lo !== lo || next.hi !== hi) setWin(next);
    };
    const onScroll = () => (frame ||= requestAnimationFrame(() => update()));
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    trackRef.current = () => update(true);
    update();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reads refs; re-run when content changes
  }, [paras, n]);

  // ── DOM ↔ text positions ────────────────────────────────────────────
  // Each span shows page text from data-o, data-n characters long. With
  // tashkeel hidden it shows them without their marks, so positions inside
  // it are converted (lib/text/tashkeel.ts).
  const hideMarks = !prefs.tashkeel;
  const spanText = (span: HTMLElement) => {
    const o = Number(span.dataset.o);
    return pagesRef.current.get(Number(span.dataset.p))?.text.slice(o, o + Number(span.dataset.n)) ?? "";
  };
  const shownAt = (span: HTMLElement, i: number) => (hideMarks ? toShown(spanText(span), i) : i);
  const originalAt = (span: HTMLElement, j: number) => (hideMarks ? toOriginal(spanText(span), j) : j);

  function rangesOn(page: number, start: number, end: number): Range[] {
    const out: Range[] = [];
    root.current?.querySelectorAll<HTMLElement>(`[data-p="${page}"]`).forEach((span) => {
      const node = span.firstChild;
      if (!node) return;
      const o = Number(span.dataset.o);
      const len = Number(span.dataset.n);
      const s = Math.max(start, o);
      const e = Math.min(end, o + len);
      if (s >= e) return;
      const r = document.createRange();
      r.setStart(node, shownAt(span, s - o));
      r.setEnd(node, shownAt(span, e - o));
      out.push(r);
    });
    return out;
  }

  const goTo = (page: number, target?: { offset?: number; start?: number }) => {
    const p = clamp(page);
    anchor.current = { page: p, offset: target?.offset ?? 0 };
    textTarget.current = target?.start !== undefined ? { page: p, start: target.start } : null;
    const { lo, hi } = winRef.current;
    if (p >= lo && p <= hi && pagesRef.current.has(p)) {
      if (!(textTarget.current && scrollToText(p, textTarget.current.start))) restore();
      else textTarget.current = null;
    } else {
      setWin({ lo: clamp(p - BEFORE), hi: clamp(p + AFTER) });
    }
  };

  useImperativeHandle(ref, () => ({
    goTo,
    // A "page" here is a screenful, keeping two lines of overlap.
    step: (dir) =>
      scrollWindowTo(window.scrollY + dir * (window.innerHeight - TOP_INSET - prefs.size * prefs.lineHeight * 2)),
    locate(node, offset) {
      const el = node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as Element);
      const span = el?.closest<HTMLElement>("[data-o]");
      if (span) {
        return { page: Number(span.dataset.p), offset: Number(span.dataset.o) + (node.nodeType === Node.TEXT_NODE ? originalAt(span, offset) : 0) };
      }
      // An element boundary: use the nearest text span before it.
      const before = node.childNodes[offset - 1] ?? el;
      const spans = before instanceof Element ? before.querySelectorAll<HTMLElement>("[data-o]") : null;
      const last = spans?.[spans.length - 1];
      return last ? { page: Number(last.dataset.p), offset: Number(last.dataset.o) + Number(last.dataset.n) } : null;
    },
    ranges: rangesOn,
    pageText: (page) => pagesRef.current.get(page)?.text ?? null,
    root: () => root.current,
  }));

  // ── Render ──────────────────────────────────────────────────────────
  const docDir = direction === "rtl" || direction === "ltr" ? direction : undefined;
  const paraDir = docDir ? undefined : "auto";

  if (failed && !pages.size) {
    return (
      <div className="grid min-h-dvh place-items-center px-6 text-center">
        <div>
          <p className="text-muted-foreground">{t("textError")}</p>
          <Button variant="outline" className="mt-4" onClick={() => qc.invalidateQueries({ queryKey: ["pages", docId] })}>
            <RotateCcw aria-hidden />
            {t("retry")}
          </Button>
        </div>
      </div>
    );
  }
  if (pending && !pages.size) {
    return (
      <div role="status" className="grid min-h-dvh place-items-center px-6 text-center">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 aria-hidden className="size-5 animate-spin" />
          <p>{t("preparingText")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-[40vh]" style={{ paddingTop: TOP_INSET + 32 }}>
      <div
        ref={root}
        lang={lang ?? undefined}
        dir={docDir}
        className={cn("reflow mx-auto [overflow-anchor:none]", prefs.justify && "reflow-justify")}
        style={{
          fontFamily: readingFont(prefs.font, prefs.arabicFont),
          // Arabic letters look smaller than Latin ones at the same size, and
          // harakat need room between lines.
          fontSize: lang === "ar" ? Math.round(prefs.size * 1.12) : prefs.size,
          lineHeight: lang === "ar" ? Math.min(2.4, prefs.lineHeight + 0.2) : prefs.lineHeight,
          maxWidth: `calc(${prefs.width}em + ${marginPx[prefs.margin] * 2}px)`,
          // Wide margins chosen on a computer would leave a phone two words a line.
          paddingInline: `min(${marginPx[prefs.margin]}px, 6vw)`,
        }}
      >
        {paras.map((para) => {
          const marks = para.segs.map((seg, i) => (
            <Fragment key={`${seg.page}:${seg.s}`}>
              {i > 0 && " "}
              {seg.mark && <span data-page-mark={seg.page} />}
              {seg.text && (
                <span data-p={seg.page} data-o={seg.s} data-n={seg.text.length}>
                  {hideMarks ? stripMarks(seg.text) : seg.text}
                </span>
              )}
            </Fragment>
          ));
          if (para.kind === "loading") {
            return (
              <div key={para.key} aria-hidden className="reflow-loading">
                {marks}
                {[92, 100, 96, 88, 60].map((w, i) => (
                  <div key={i} className="mb-[0.6em] h-[0.9em] rounded bg-muted" style={{ width: `${w}%` }} />
                ))}
              </div>
            );
          }
          // A page without text (a blank or picture page) shows nothing: only its
          // page marker stays, so going to that page and saving progress still work.
          if (para.kind === "empty") {
            return (
              <div key={para.key} aria-hidden className="reflow-empty">
                {marks}
              </div>
            );
          }
          const first = para.segs[0];
          return (
            <Fragment key={para.key}>
              {help && first.mark && help.startsPart(first.page) && (
                // Going to the chapter's page lands here, above its text.
                <div data-page-mark={first.page} className="reflow-help">
                  <Button variant="outline" size="sm" onClick={() => help.onIdea(first.page)}>
                    <Lightbulb aria-hidden className="text-brand" />
                    {t("ideaFirst")}
                  </Button>
                </div>
              )}
              {para.kind === "h" ? <h2 dir={paraDir}>{marks}</h2> : <p dir={paraDir}>{marks}</p>}
              {help && worthExplaining(para) && (
                <SimpleExplanation
                  docId={docId}
                  text={paraText(para)}
                  explainLang={help.explainLang}
                  open={explained.has(para.key)}
                  onToggle={() =>
                    setExplained((was) => {
                      const now = new Set(was);
                      if (!now.delete(para.key)) now.add(para.key);
                      return now;
                    })
                  }
                />
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
});
