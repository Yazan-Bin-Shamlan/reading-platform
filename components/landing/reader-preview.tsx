"use client";

import { Bookmark, Sparkles, Square, Volume2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Fragment, useState } from "react";
import { speak, stopSpeaking, useSpeaking } from "@/lib/speech";
import { cn } from "@/lib/utils";

type Term = {
  word: string;
  pos: string;
  meaning: string;
  gloss: string;
  phrase?: boolean;
};
/** A page: plain text and marked terms, in reading order. */
type Piece = string | Term;

// Each language shows a page in that language, explained the way Smart Assist
// explains it: Arabic first for an Arabic page; English with the Arabic for an English one.
const AR = {
  lang: "ar" as const,
  title: "حكايات الرحالة",
  paragraphs: [
    [
      "وكان التاجرُ إذا أقبل الليلُ جلس إلى أصحابه يحدّثهم عن أسفاره، فيصف لهم البلدان وما فيها من ",
      {
        word: "العجائب",
        pos: "اسم، جمع «عجيبة»",
        meaning: "الأمور الغريبة المدهشة التي لا يُرى مثلها كثيرًا.",
        gloss: "wonders, marvels",
      },
      "، ويُكثر من ",
      {
        word: "الإطناب",
        pos: "اسم",
        meaning: "الإطالة في الكلام وزيادة التفصيل عن الحاجة.",
        gloss: "verbosity, long-windedness",
      },
      " حتى ",
      {
        word: "ضاقوا به ذرعًا",
        pos: "تعبير",
        meaning: "ملّوا منه ولم يعودوا يحتملونه.",
        gloss: "they grew tired of it",
        phrase: true,
      },
      ".",
    ],
    [
      "ثم أدركوا أنّ في حديثه شيئًا من ",
      {
        word: "المبالغة",
        pos: "اسم",
        meaning: "وصف الشيء بأكبر من حقيقته.",
        gloss: "exaggeration",
      },
      "، فصاروا يسمعون ولا يصدّقون…",
    ],
  ] as Piece[][],
  first: "الإطناب",
};

const EN = {
  lang: "en" as const,
  title: "Pride and Prejudice",
  paragraphs: [
    [
      "Elizabeth listened with ",
      {
        word: "astonishment",
        pos: "noun",
        meaning: "A feeling of very great surprise.",
        gloss: "الدهشة الشديدة",
      },
      ", though her ",
      {
        word: "composure",
        pos: "noun",
        meaning:
          "The state of being calm and in control of yourself, especially in a difficult situation.",
        gloss: "رباطة الجأش، الهدوء",
      },
      " did not entirely fail her. She had never imagined that a single evening could ",
      {
        word: "alter so much",
        pos: "phrase",
        meaning: "To change things a great deal.",
        gloss: "يغيّر الكثير",
        phrase: true,
      },
      ".",
    ],
    [
      "The ",
      {
        word: "prospect",
        pos: "noun",
        meaning: "Something you expect or that may happen in the future.",
        gloss: "الاحتمال، ما يُتوقَّع",
      },
      " of the ball now seemed less a pleasure than a trial…",
    ],
  ] as Piece[][],
  first: "composure",
};

const terms = (paragraphs: Piece[][]) =>
  paragraphs.flat().filter((p): p is Term => typeof p !== "string");

const PUNCT = /^[.,،…:;!?؟]+/;
/** Each term with the punctuation right after it, so a line never starts with "." or "،". */
function withPunctuation(
  pieces: Piece[],
): (string | { term: Term; after: string })[] {
  const out: (string | { term: Term; after: string })[] = [];
  pieces.forEach((piece, i) => {
    if (typeof piece !== "string") {
      const next = pieces[i + 1];
      out.push({
        term: piece,
        after: typeof next === "string" ? (next.match(PUNCT)?.[0] ?? "") : "",
      });
    } else {
      const prev = pieces[i - 1];
      out.push(
        prev && typeof prev !== "string" ? piece.replace(PUNCT, "") : piece,
      );
    }
  });
  return out;
}

/**
 * The reader on the landing page, drawn in HTML and working like the real
 * one: tap a marked word to see its card, and listen to it.
 */
export function ReaderPreview() {
  const t = useTranslations("landing");
  const page = useLocale() === "ar" ? AR : EN;
  const [selected, setSelected] = useState(page.first);
  const term = terms(page.paragraphs).find((x) => x.word === selected)!;
  const speaking = useSpeaking() === `preview:${term.word}`;
  const other = page.lang === "ar" ? "en" : "ar";

  return (
    <figure className="relative mx-auto w-full max-w-md">
      <div
        aria-hidden
        className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-brand/15 via-transparent to-brand/5 blur-2xl"
      />
      <div className="rounded-3xl border bg-card shadow-xl shadow-foreground/5">
        <div className="flex items-center justify-between border-b px-5 py-3 text-xs text-muted-foreground">
          <span className="truncate font-medium text-foreground/80">
            {page.title}
          </span>
          <span aria-hidden className="flex items-center gap-3">
            <Sparkles className="size-3.5 text-brand" />
            <Bookmark className="size-3.5" />
            <span dir="ltr" className="tabular-nums">
              12 / 340
            </span>
          </span>
        </div>
        <div
          dir={page.lang === "ar" ? "rtl" : "ltr"}
          lang={page.lang}
          className={cn(
            "space-y-3 px-6 pt-5 pb-16 font-serif text-foreground/90",
            page.lang === "ar"
              ? "text-[1.05rem] leading-8"
              : "text-left text-[0.95rem] leading-7",
          )}
        >
          {page.paragraphs.map((pieces, i) => (
            <p key={i} className={i > 0 ? "text-foreground/60" : undefined}>
              {withPunctuation(pieces).map((part, j) => {
                if (typeof part === "string")
                  return <Fragment key={j}>{part}</Fragment>;
                const piece = part.term;
                return (
                  <span key={j} className="whitespace-nowrap">
                    <button
                      type="button"
                      aria-pressed={piece.word === selected}
                      onClick={() => setSelected(piece.word)}
                      className={cn(
                        "cursor-pointer rounded-sm px-0.5 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        piece.phrase
                          ? "bg-[rgb(250_204_21)]/30 hover:bg-[rgb(250_204_21)]/45"
                          : "bg-brand/12 underline decoration-brand/60 decoration-dotted underline-offset-4 hover:bg-brand/20",
                        piece.word === selected &&
                          "bg-brand/25 ring-1 ring-brand/50",
                      )}
                    >
                      {piece.word}
                    </button>
                    {part.after}
                  </span>
                );
              })}
            </p>
          ))}
        </div>
      </div>

      <div
        role="status"
        aria-live="polite"
        className="relative -mt-12 ms-8 rounded-2xl border bg-popover p-4 shadow-lg sm:ms-16"
      >
        <div
          key={term.word}
          className="animate-in duration-200 fade-in slide-in-from-bottom-1"
        >
          <div className="flex items-start justify-between gap-3">
            <div dir={page.lang === "ar" ? "rtl" : "ltr"} lang={page.lang}>
              <p
                className={cn(
                  "font-serif font-semibold",
                  page.lang === "ar" ? "text-xl" : "text-lg",
                )}
              >
                {term.word}
              </p>
              <p className="text-xs text-muted-foreground">{term.pos}</p>
            </div>
            <button
              type="button"
              aria-label={speaking ? t("previewStop") : t("previewListen")}
              onClick={() =>
                speaking
                  ? stopSpeaking()
                  : speak(term.word, {
                      key: `preview:${term.word}`,
                      lang: page.lang,
                      engine: "device",
                    })
              }
              className="grid size-8 shrink-0 place-items-center rounded-full border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {speaking ? (
                <Square className="size-3.5" />
              ) : (
                <Volume2 className="size-4" />
              )}
            </button>
          </div>
          <p
            dir={page.lang === "ar" ? "rtl" : "ltr"}
            lang={page.lang}
            className="mt-2 text-start text-sm leading-relaxed"
          >
            {term.meaning}
          </p>
          <p
            dir={other === "ar" ? "rtl" : "ltr"}
            lang={other}
            className="mt-1 text-end text-sm text-muted-foreground"
          >
            {term.gloss}
          </p>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-sm text-muted-foreground">
        {t("previewHint")}
      </figcaption>
    </figure>
  );
}
