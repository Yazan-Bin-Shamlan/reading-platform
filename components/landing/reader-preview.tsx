import { Bookmark, Sparkles, Volume2 } from "lucide-react";

/**
 * A still picture of the reader, drawn in HTML: a page with Smart Assist's
 * marks and the card it opens, as the assist shows it to an Arabic speaker
 * learning English: the English meaning, then the Arabic.
 */
export function ReaderPreview() {
  const mark = "rounded-sm bg-brand/12 px-0.5 underline decoration-brand/60 decoration-dotted underline-offset-4";
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md select-none">
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-brand/15 via-transparent to-brand/5 blur-2xl" />
      <div className="rounded-3xl border bg-card shadow-xl shadow-foreground/5">
        <div className="flex items-center justify-between border-b px-5 py-3 text-xs text-muted-foreground">
          <span className="truncate font-medium text-foreground/80">Pride and Prejudice</span>
          <span className="flex items-center gap-3">
            <Sparkles className="size-3.5 text-brand" />
            <Bookmark className="size-3.5" />
            <span className="tabular-nums">12 / 340</span>
          </span>
        </div>
        <div dir="ltr" lang="en" className="space-y-3 px-6 pt-5 pb-16 text-left font-serif text-[0.95rem] leading-7 text-foreground/90">
          <p>
            Elizabeth listened with <span className={mark}>astonishment</span>, though her{" "}
            <span className={mark}>composure</span> did not entirely fail her. She had never
            imagined that a single evening could <span className="rounded-sm bg-[rgb(250_204_21)]/35 px-0.5">alter so much</span>.
          </p>
          <p className="text-foreground/60">
            The <span className={mark}>prospect</span> of the ball now seemed less a pleasure than a trial…
          </p>
        </div>
      </div>
      <div className="relative -mt-12 ms-8 rounded-2xl border bg-popover p-4 shadow-lg sm:ms-16">
        <div className="flex items-start justify-between gap-3">
          <div dir="ltr" lang="en">
            <p className="font-serif text-lg font-semibold">composure</p>
            <p className="text-xs text-muted-foreground">noun</p>
          </div>
          <span className="grid size-8 place-items-center rounded-full border text-muted-foreground">
            <Volume2 className="size-4" />
          </span>
        </div>
        <p dir="ltr" lang="en" className="mt-2 text-left text-sm leading-relaxed">
          The state of being calm and in control of yourself, especially in a difficult situation.
        </p>
        <p className="mt-1 text-right text-sm text-muted-foreground" dir="rtl" lang="ar">
          رباطة الجأش، الهدوء
        </p>
      </div>
    </div>
  );
}
