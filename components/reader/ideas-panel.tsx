"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Lightbulb, Loader2, RotateCcw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { PlacedIdeas } from "@/lib/assist/ideas";
import type { TocEntry } from "@/lib/library/schemas";
import { sectionOf, type Section } from "@/lib/reader/chapters";

type Reply = { status: string; section?: Section; result?: PlacedIdeas };
type Jump = { page: number; start: number; end: number };

/**
 * «الفوائد»: what the chapter being read offers. A summary, the useful ideas
 * with their benefit and an example from the book (tap to go there), and
 * questions to check understanding. Written in the interface language.
 */
export function IdeasPanel({
  open,
  onOpenChange,
  side,
  docId,
  page,
  pageCount,
  toc,
  bookLang,
  onJump,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side: "left" | "right";
  docId: string;
  page: number;
  pageCount: number;
  toc: TocEntry[];
  bookLang: "ar" | "en" | null;
  onJump: (at: Jump) => void;
}) {
  const t = useTranslations("ideas");
  const lang = useLocale() === "ar" ? "ar" : "en";
  const section = sectionOf(toc, page, Math.max(pageCount, page + 1));

  const q = useQuery({
    queryKey: ["ideas", docId, section.from, lang],
    enabled: open,
    staleTime: Infinity,
    retry: false,
    queryFn: async (): Promise<Reply> => {
      const res = await fetch(`/api/documents/${docId}/ideas`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ page: section.from, lang }),
      });
      return (await res.json().catch(() => ({ status: "error" }))) as Reply;
    },
    // The text is still being extracted: ask again shortly.
    refetchInterval: (query) => (query.state.data?.status === "pending" ? 2000 : false),
  });

  const status = q.isFetching && q.data?.status !== "pending" ? "loading" : (q.data?.status ?? "loading");
  const result = q.data?.result;
  const where = section.title ?? t("pages", { from: section.from + 1, to: section.to });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} className="w-[min(30rem,94vw)] gap-0 p-0 sm:max-w-none">
        <SheetHeader className="border-b pe-12">
          <SheetTitle className="flex items-center gap-2">
            <Lightbulb aria-hidden className="size-5 text-brand" />
            {t("title")}
          </SheetTitle>
          <SheetDescription dir="auto" className="line-clamp-2">
            {where}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {status === "loading" || status === "pending" ? (
            <div role="status" className="space-y-5">
              <p className="flex items-center gap-2 text-sm">
                <Loader2 aria-hidden className="size-4 animate-spin text-brand" />
                {t("loading")}
              </p>
              <p className="text-xs text-muted-foreground">{t("loadingHint")}</p>
              {[90, 100, 75, 95, 60].map((w, i) => (
                <div key={i} className="h-3 animate-pulse rounded bg-muted" style={{ width: `${w}%` }} />
              ))}
            </div>
          ) : status === "ok" && result ? (
            <div className="space-y-8">
              {result.summary && (
                <section className="space-y-2">
                  <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{t("summary")}</h3>
                  <p className="leading-relaxed">{result.summary}</p>
                </section>
              )}

              {result.ideas.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{t("ideasHeading")}</h3>
                  <ol className="space-y-3">
                    {result.ideas.map((idea, i) => (
                      <li key={i} className="rounded-2xl border bg-card p-4">
                        <div className="flex items-start gap-3">
                          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand/12 text-xs font-semibold text-brand tabular-nums">
                            {i + 1}
                          </span>
                          <div className="min-w-0 space-y-2">
                            <p className="font-semibold">{idea.title}</p>
                            <p className="text-sm leading-relaxed text-muted-foreground">{idea.benefit}</p>
                            {idea.example && idea.at && (
                              <button
                                type="button"
                                onClick={() => onJump(idea.at!)}
                                className="group block w-full rounded-xl border-s-2 border-brand/60 bg-muted/50 px-3 py-2 text-start transition-colors hover:bg-muted"
                              >
                                <span dir="auto" lang={bookLang ?? undefined} className="block font-serif text-sm leading-relaxed">
                                  «{idea.example}»
                                </span>
                                <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-brand">
                                  {t("fromBook", { page: idea.at.page + 1 })}
                                  <ArrowUpRight aria-hidden className="size-3.5 rtl:-scale-x-100" />
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {result.questions.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{t("questions")}</h3>
                  <ol className="list-inside list-decimal space-y-2 text-sm leading-relaxed">
                    {result.questions.map((question, i) => (
                      <li key={i}>{question}</li>
                    ))}
                  </ol>
                </section>
              )}

              <p className="text-xs text-muted-foreground">{t("aiNote")}</p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {status === "empty" || status === "off" || status === "limit" || status === "paused" || status === "aiBusy" || status === "unavailable"
                  ? t(`errors.${status}`)
                  : t("errors.error")}
              </p>
              {status !== "off" && status !== "empty" && status !== "unavailable" && (
                <Button variant="outline" size="sm" onClick={() => q.refetch()}>
                  <RotateCcw aria-hidden />
                  {t("retry")}
                </Button>
              )}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
