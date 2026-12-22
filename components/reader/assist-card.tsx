"use client";

import { useQuery } from "@tanstack/react-query";
import { BookmarkCheck, BookmarkPlus, Check, ExternalLink, Sparkles, Volume2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { canSpeak, speak } from "@/lib/speech";
import { isEntity, type MoreExplanation, type ParagraphExplanation, type Term } from "@/lib/ai/schemas";
import type { ExplainLang } from "@/lib/assist/filter";
import type { GroundedEntity } from "@/lib/ai/provider";
import { cn } from "@/lib/utils";

/** What the card is about: a marked term, a selection to look up, or a passage to explain. */
export type CardTarget =
  | { mode: "term"; term: Term; page: number; sentence: string }
  | { mode: "lookup"; text: string; sentence: string; page: number; s: number; e: number }
  | { mode: "paragraph"; text: string };

type ExplainKind = "lookup" | "more" | "paragraph";
type ExplainResponse<T> = {
  status: "ok" | "paused" | "limit" | "unavailable" | "off" | "empty" | "aiBusy" | "error";
  result?: T;
  until?: string;
};

async function explain<T>(docId: string, kind: ExplainKind, text: string, context: string): Promise<ExplainResponse<T>> {
  const res = await fetch("/api/assist/explain", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ docId, kind, text, context }),
  });
  return res.json().catch(() => ({ status: "error" }));
}

function useExplain<T>(docId: string, kind: ExplainKind, text: string, context: string, enabled = true) {
  return useQuery({
    queryKey: ["explain", docId, kind, text, context],
    queryFn: () => explain<T>(docId, kind, text, context),
    enabled,
    staleTime: Infinity,
    retry: false,
  });
}

const isArabic = (s: string) => /[؀-ۿ]/.test(s);

export function Shimmer({ lines = 3 }: { lines?: number }) {
  return (
    <div className="flex flex-col gap-2 py-1" aria-hidden>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-3.5 animate-pulse rounded bg-muted" style={{ width: `${[90, 75, 60, 80][i % 4]}%` }} />
      ))}
    </div>
  );
}

function Problem({ status, until }: { status: string; until?: string }) {
  const t = useTranslations("assist");
  const time = until ? new Date(until).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "";
  const key = ["paused", "limit", "unavailable", "off", "empty", "busy", "aiBusy"].includes(status) ? status : "error";
  return <p className="text-sm text-muted-foreground">{t(`problem.${key}`, { time })}</p>;
}

function Section({ label, children, ar, large }: { label?: string; children: React.ReactNode; ar?: boolean; large?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      {label && <span className="text-[0.7rem] font-medium tracking-wide text-muted-foreground uppercase">{label}</span>}
      <p dir={ar ? "rtl" : "auto"} lang={ar ? "ar" : undefined} className={cn(large ? "text-base leading-loose" : "text-sm leading-relaxed", ar && "font-[family-name:var(--stack-ui)]")}>
        {children}
      </p>
    </div>
  );
}

function DemoNote() {
  const t = useTranslations("assist");
  return <p className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">{t("demoNote")}</p>;
}

/** Shared frame: the term, how to say it, and the card's body. */
function Header({ text, sub, audio = true }: { text: string; sub?: string; audio?: boolean }) {
  const t = useTranslations("assist");
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <p dir="auto" className="font-serif text-lg leading-tight font-semibold break-words">
          {text}
        </p>
        {sub && (
          <p dir="auto" className="mt-0.5 text-xs text-muted-foreground">
            {sub}
          </p>
        )}
      </div>
      {audio && canSpeak() && (
        <Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label={t("listen")} onClick={() => speak(text)}>
          <Volume2 aria-hidden />
        </Button>
      )}
    </div>
  );
}

function MoreSection({ docId, text, sentence, explainLang }: { docId: string; text: string; sentence: string; explainLang: ExplainLang }) {
  const q = useExplain<MoreExplanation>(docId, "more", text, sentence);
  if (q.isLoading) return <Shimmer lines={4} />;
  const d = q.data;
  if (!d || d.status !== "ok" || !d.result) return <Problem status={d?.status ?? "error"} until={d?.until} />;
  const r = d.result;
  return (
    <div className="flex flex-col gap-2 border-t pt-2">
      {explainLang !== "ar" && <Section>{r.more}</Section>}
      {explainLang !== "en" && <Section ar>{r.moreAr}</Section>}
      {r.examples.map((ex) => (
        <p key={ex} dir="auto" className="text-sm text-muted-foreground italic">
          {ex}
        </p>
      ))}
    </div>
  );
}

type WordActions = {
  saved: boolean;
  onSave: () => void;
  onKnow: () => void;
};

/** A difficult word or phrase: translation, plain meaning, meaning here, example. */
function WordBody({
  docId,
  term,
  sentence,
  explainLang,
  actions,
}: {
  docId: string;
  term: Term;
  sentence: string;
  explainLang: ExplainLang;
  actions: WordActions;
}) {
  const t = useTranslations("assist");
  const [more, setMore] = useState(false);
  const arabicDoc = isArabic(term.text);
  const showEn = explainLang !== "ar";
  const showAr = explainLang !== "en";
  const sub = [term.ipa, term.pos].filter(Boolean).join(" · ");

  return (
    <div className="flex flex-col gap-2.5">
      <Header text={term.text} sub={sub} />
      {arabicDoc ? (
        <>
          {term.simple && <Section label={t("meaning")} ar>{term.simple}</Section>}
          {term.context && <Section label={t("inThisSentence")} ar>{term.context}</Section>}
          {term.translation && showEn && <Section label={t("inEnglish")}>{term.translation}</Section>}
        </>
      ) : (
        <>
          {term.translation && showAr && (
            <p dir="rtl" lang="ar" className="font-[family-name:var(--stack-ui)] text-xl leading-snug font-medium text-brand">
              {term.translation}
            </p>
          )}
          {showEn && term.simple && <Section label={t("meaning")}>{term.simple}</Section>}
          {!showEn && term.simpleAr && <Section label={t("meaning")} ar>{term.simpleAr}</Section>}
          {(term.context || term.contextAr) && (
            <div className="rounded-lg bg-muted/60 px-2.5 py-2">
              <span className="text-[0.7rem] font-medium tracking-wide text-muted-foreground uppercase">{t("inThisSentence")}</span>
              {showEn && term.context && <p className="text-sm leading-relaxed">{term.context}</p>}
              {showAr && term.contextAr && (
                <p dir="rtl" lang="ar" className="text-sm leading-relaxed">
                  {term.contextAr}
                </p>
              )}
            </div>
          )}
        </>
      )}
      {term.example && <p dir="auto" className="text-sm text-muted-foreground italic">“{term.example}”</p>}
      {more && <MoreSection docId={docId} text={term.text} sentence={sentence} explainLang={explainLang} />}
      <div className="-mx-1 flex flex-wrap gap-1 pt-0.5">
        {!more && (
          <Button variant="ghost" size="sm" onClick={() => setMore(true)}>
            <Sparkles aria-hidden />
            {t("explainMore")}
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={actions.onSave} disabled={actions.saved}>
          {actions.saved ? <BookmarkCheck aria-hidden className="text-brand" /> : <BookmarkPlus aria-hidden />}
          {actions.saved ? t("saved") : t("save")}
        </Button>
        <Button variant="ghost" size="sm" onClick={actions.onKnow}>
          <Check aria-hidden />
          {t("know")}
        </Button>
      </div>
    </div>
  );
}

/**
 * Google's search suggestions, shown as Google sends them (its terms ask for
 * that), in a frame so their styles stay theirs. Links open in a new tab.
 */
function SearchSuggestions({ html }: { html: string }) {
  return (
    <iframe
      title="Google Search"
      srcDoc={`<!doctype html><base target="_blank"><body style="margin:0">${html}</body>`}
      sandbox="allow-popups allow-popups-to-escape-sandbox"
      className="h-14 w-full rounded-md border-0"
    />
  );
}

/** A person, place, organisation or event: who or what it is (a web search, or the AI's own knowledge), and why it's mentioned. */
function EntityBody({ term, explainLang }: { term: Term; explainLang: ExplainLang }) {
  const t = useTranslations("assist");
  const uiAr = useLocale() === "ar";
  const kind = term.kind as "person" | "place" | "org" | "event";
  const name = term.nameEn || term.text;
  const alt = term.nameAr && term.nameAr !== name ? term.nameAr : "";
  const q = useQuery({
    queryKey: ["entity", kind, name, alt, uiAr],
    queryFn: async () => {
      const res = await fetch(`/api/assist/entity?${new URLSearchParams({ name, kind, alt, out: uiAr ? "ar" : "en" })}`);
      return (await res.json().catch(() => ({ status: "error" }))) as {
        status: string;
        source?: "deepseek" | "web" | "google" | "ai";
        /** A web search's answer, with its sources. */
        searched?: (Omit<GroundedEntity, "suggestions"> & { suggestions?: string | null }) | null;
        text?: string;
        until?: string;
      };
    },
    staleTime: Infinity,
    retry: false,
  });
  const g = q.data?.searched;
  const text = q.data?.text;
  const showEn = explainLang !== "ar";
  const showAr = explainLang !== "en";
  // English in `why`, Arabic in `whyAr`; if only one came back, show it whatever the setting.
  const why = [showEn || !term.whyAr ? term.why : "", showAr || !term.why ? term.whyAr : ""].filter(Boolean);
  const status = q.data?.status ?? "error";

  return (
    <div className="flex flex-col gap-2.5">
      <Header
        text={(uiAr ? term.nameAr : term.nameEn) ?? term.text}
        sub={(uiAr ? term.nameEn : term.nameAr) ?? ""}
        audio={false}
      />

      {q.isLoading ? (
        <Shimmer lines={3} />
      ) : g ? (
        <div className="flex flex-col gap-2">
          <p dir="auto" className="text-sm leading-relaxed">
            {g.text}
          </p>
          {g.sources.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className="text-muted-foreground">{t("sources")}</span>
              {g.sources.slice(0, 4).map((s) => (
                <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="inline-flex max-w-40 items-center gap-1 truncate text-brand hover:underline">
                  <span className="truncate">{s.title}</span>
                  <ExternalLink aria-hidden className="size-3 shrink-0" />
                </a>
              ))}
            </div>
          )}
          {g.suggestions && <SearchSuggestions html={g.suggestions} />}
        </div>
      ) : text ? (
        <p dir="auto" className="text-sm leading-relaxed">
          {text}
        </p>
      ) : status === "not-found" ? (
        <p className="rounded-md bg-muted/60 px-2 py-1.5 text-sm text-muted-foreground">{t(`notFound.${kind}`)}</p>
      ) : (
        <Problem status={status} until={q.data?.until} />
      )}

      {why.length > 0 && (
        <div className="rounded-lg bg-muted/60 px-2.5 py-2">
          <span className="text-[0.7rem] font-medium tracking-wide text-muted-foreground uppercase">{t("whyMentioned")}</span>
          {why.map((w) => (
            <p key={w} dir="auto" className="text-sm leading-relaxed">
              {w}
            </p>
          ))}
        </div>
      )}

      {g ? (
        <p className="text-[0.7rem] text-muted-foreground">{t(q.data?.source === "google" ? "sourceGoogle" : "sourceWeb")}</p>
      ) : (
        text && <p className="text-[0.7rem] text-muted-foreground">{t("sourceAi")}</p>
      )}
    </div>
  );
}

function LookupBody({
  docId,
  target,
  explainLang,
  actions,
}: {
  docId: string;
  target: Extract<CardTarget, { mode: "lookup" }>;
  explainLang: ExplainLang;
  actions: (term: Term) => WordActions;
}) {
  const q = useExplain<Term>(docId, "lookup", target.text, target.sentence);
  if (q.isLoading) return <Shimmer lines={4} />;
  const d = q.data;
  if (!d || d.status !== "ok" || !d.result) return <Problem status={d?.status ?? "error"} until={d?.until} />;
  const term = d.result;
  return isEntity(term.kind) ? (
    <EntityBody term={term} explainLang={explainLang} />
  ) : (
    <WordBody docId={docId} term={term} sentence={target.sentence} explainLang={explainLang} actions={actions(term)} />
  );
}

/** A passage in simple words; `inline` is the roomier version shown under a paragraph. */
export function ParagraphBody({ docId, text, explainLang, inline }: { docId: string; text: string; explainLang: ExplainLang; inline?: boolean }) {
  const t = useTranslations("assist");
  const arFirst = useLocale() === "ar";
  const q = useExplain<ParagraphExplanation>(docId, "paragraph", text, "");
  return (
    <div className="flex flex-col gap-2.5">
      {!inline && (
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <Sparkles aria-hidden className="size-4 text-brand" />
          {t("paragraphTitle")}
        </p>
      )}
      {q.isLoading ? (
        <Shimmer lines={5} />
      ) : q.data?.status !== "ok" || !q.data.result ? (
        <>
          <Problem status={q.data?.status ?? "error"} until={q.data?.until} />
          {inline && q.data?.status !== "off" && q.data?.status !== "unavailable" && (
            <Button variant="outline" size="sm" className="self-start" disabled={q.isFetching} onClick={() => q.refetch()}>
              {t("tryAgain")}
            </Button>
          )}
        </>
      ) : (
        <>
          {arFirst && explainLang !== "en" && <Section ar large={inline}>{q.data.result.summaryAr}</Section>}
          {explainLang !== "ar" && <Section large={inline}>{q.data.result.summary}</Section>}
          {!arFirst && explainLang !== "en" && <Section ar large={inline}>{q.data.result.summaryAr}</Section>}
          {q.data.result.points.length > 0 && (
            <ul className="list-disc ps-5 text-sm text-muted-foreground">
              {q.data.result.points.map((p) => (
                <li key={p} dir="auto">
                  {p}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

export function AssistCard({
  docId,
  target,
  explainLang,
  demo,
  actions,
}: {
  docId: string;
  target: CardTarget;
  explainLang: ExplainLang;
  demo: boolean;
  actions: (term: Term, page: number, sentence: string) => WordActions;
}) {
  return (
    <div className="flex w-[min(21rem,calc(100vw-1.5rem))] flex-col gap-2.5 p-3" aria-live="polite">
      {target.mode === "paragraph" ? (
        <ParagraphBody docId={docId} text={target.text} explainLang={explainLang} />
      ) : target.mode === "lookup" ? (
        <LookupBody
          docId={docId}
          target={target}
          explainLang={explainLang}
          actions={(term) => actions({ ...term, s: target.s, e: target.e }, target.page, target.sentence)}
        />
      ) : isEntity(target.term.kind) ? (
        <EntityBody term={target.term} explainLang={explainLang} />
      ) : (
        <WordBody
          docId={docId}
          term={target.term}
          sentence={target.sentence}
          explainLang={explainLang}
          actions={actions(target.term, target.page, target.sentence)}
        />
      )}
      {demo && <DemoNote />}
    </div>
  );
}
