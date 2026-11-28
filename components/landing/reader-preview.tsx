import { Bookmark, Sparkles, Volume2 } from "lucide-react";
import { useLocale } from "next-intl";

const mark = "rounded-sm bg-brand/12 px-0.5 underline decoration-brand/60 decoration-dotted underline-offset-4";
const highlight = "rounded-sm bg-[rgb(250_204_21)]/35 px-0.5";

/**
 * A still picture of the reader, drawn in HTML: a page with Smart Assist's
 * marks and the card it opens. Each language shows a page in that language,
 * explained the way the assist explains it (Arabic first for an Arabic page,
 * English first with the Arabic for an English one).
 */
export function ReaderPreview() {
  const ar = useLocale() === "ar";
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md select-none">
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-brand/15 via-transparent to-brand/5 blur-2xl" />
      <div className="rounded-3xl border bg-card shadow-xl shadow-foreground/5">
        <div className="flex items-center justify-between border-b px-5 py-3 text-xs text-muted-foreground">
          <span className="truncate font-medium text-foreground/80">{ar ? "حكايات الرحالة" : "Pride and Prejudice"}</span>
          <span className="flex items-center gap-3">
            <Sparkles className="size-3.5 text-brand" />
            <Bookmark className="size-3.5" />
            <span dir="ltr" className="tabular-nums">
              12 / 340
            </span>
          </span>
        </div>
        {ar ? <ArabicPage /> : <EnglishPage />}
      </div>
      <div className="relative -mt-12 ms-8 rounded-2xl border bg-popover p-4 shadow-lg sm:ms-16">{ar ? <ArabicCard /> : <EnglishCard />}</div>
    </div>
  );
}

function EnglishPage() {
  return (
    <div dir="ltr" lang="en" className="space-y-3 px-6 pt-5 pb-16 text-left font-serif text-[0.95rem] leading-7 text-foreground/90">
      <p>
        Elizabeth listened with <span className={mark}>astonishment</span>, though her <span className={mark}>composure</span> did
        not entirely fail her. She had never imagined that a single evening could <span className={highlight}>alter so much</span>.
      </p>
      <p className="text-foreground/60">
        The <span className={mark}>prospect</span> of the ball now seemed less a pleasure than a trial…
      </p>
    </div>
  );
}

function ArabicPage() {
  return (
    <div dir="rtl" lang="ar" className="space-y-3 px-6 pt-5 pb-16 font-serif text-[1.05rem] leading-8 text-foreground/90">
      <p>
        وكان التاجرُ إذا أقبل الليلُ جلس إلى أصحابه يحدّثهم عن أسفاره، فيصف لهم البلدان وما فيها من{" "}
        <span className={mark}>العجائب</span>، ويُكثر من <span className={mark}>الإطناب</span> حتى{" "}
        <span className={highlight}>ضاقوا به ذرعًا</span>.
      </p>
      <p className="text-foreground/60">
        ثم أدركوا أنّ في حديثه شيئًا من <span className={mark}>المبالغة</span>، فصاروا يسمعون ولا يصدّقون…
      </p>
    </div>
  );
}

function SpeakIcon() {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full border text-muted-foreground">
      <Volume2 className="size-4" />
    </span>
  );
}

function EnglishCard() {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div dir="ltr" lang="en">
          <p className="font-serif text-lg font-semibold">composure</p>
          <p className="text-xs text-muted-foreground">noun</p>
        </div>
        <SpeakIcon />
      </div>
      <p dir="ltr" lang="en" className="mt-2 text-left text-sm leading-relaxed">
        The state of being calm and in control of yourself, especially in a difficult situation.
      </p>
      <p className="mt-1 text-right text-sm text-muted-foreground" dir="rtl" lang="ar">
        رباطة الجأش، الهدوء
      </p>
    </>
  );
}

function ArabicCard() {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-serif text-xl font-semibold">الإطناب</p>
          <p className="text-xs text-muted-foreground">اسم</p>
        </div>
        <SpeakIcon />
      </div>
      <p className="mt-2 text-sm leading-relaxed">الإطالة في الكلام وزيادة التفصيل عن الحاجة.</p>
      <p dir="ltr" lang="en" className="mt-1 text-right text-sm text-muted-foreground">
        verbosity, long-windedness
      </p>
    </>
  );
}
