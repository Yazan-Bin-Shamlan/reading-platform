"use client";

import { ChevronDown, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ExplainLang } from "@/lib/assist/filter";
import { cn } from "@/lib/utils";
import { ParagraphBody } from "./assist-card";

/** «بسّطها لي»: under a paragraph, what it means in simple words. Asked for only when opened, then kept. */
export function SimpleExplanation({
  docId,
  text,
  explainLang,
  open,
  onToggle,
}: {
  docId: string;
  text: string;
  explainLang: ExplainLang;
  open: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("assist");
  const rtl = useLocale() === "ar";
  return (
    <div data-explain className="reflow-help" dir={rtl ? "rtl" : "ltr"}>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <Sparkles aria-hidden className="size-3.5 text-brand" />
        {t(open ? "simplifyHide" : "simplify")}
        <ChevronDown aria-hidden className={cn("size-3.5 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div aria-live="polite" className="mt-1.5 rounded-2xl border-s-2 border-brand/60 bg-muted/50 px-4 py-3">
          <ParagraphBody docId={docId} text={text.slice(0, 4000)} explainLang={explainLang} inline />
        </div>
      )}
    </div>
  );
}
