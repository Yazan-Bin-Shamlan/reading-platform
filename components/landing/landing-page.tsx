import { ArrowLeft, ArrowRight, BookOpenText, Compass, Headphones, Layers, LibraryBig, Sparkles, Upload } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { ReaderPreview } from "./reader-preview";

const FEATURES = [
  { key: "assist", icon: Sparkles },
  { key: "modes", icon: BookOpenText },
  { key: "words", icon: Layers },
  { key: "explore", icon: Compass },
  { key: "listen", icon: Headphones },
  { key: "library", icon: LibraryBig },
] as const;

const STEPS = [
  { key: "add", icon: Upload },
  { key: "read", icon: Sparkles },
  { key: "keep", icon: Layers },
] as const;

const SOURCES = ["Project Gutenberg", "DOAB", "arXiv", "Internet Archive", "Arabic Collections Online", "Europe PMC", "OpenAlex"];

/** The public front page: what Qiraa is, and the way in. */
export async function LandingPage({ signedIn }: { signedIn: boolean }) {
  const t = await getTranslations("landing");
  const Arrow = (await getLocale()) === "ar" ? ArrowLeft : ArrowRight;
  const start = signedIn ? "/" : "/sign-in";

  return (
    <>
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-14 px-4 pt-10 pb-20 sm:px-6 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-28">
        <div className="max-w-xl">
          <p className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <Sparkles aria-hidden className="size-3.5 text-brand" />
            {t("badge")}
          </p>
          <h1 className="mt-6 font-serif text-4xl leading-[1.15] font-semibold tracking-tight text-balance sm:text-5xl lg:text-[3.4rem]">
            {t("title")}
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-pretty text-muted-foreground">{t("subtitle")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" className="h-12 px-6 text-base" asChild>
              <Link href={start}>
                {signedIn ? t("openApp") : t("start")}
                <Arrow aria-hidden />
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="h-12 px-6 text-base" asChild>
              <Link href="/explore">
                <Compass aria-hidden />
                {t("browse")}
              </Link>
            </Button>
          </div>
        </div>
        <ReaderPreview />
      </section>

      {/* Features */}
      <section id="features" aria-labelledby="features-title" className="scroll-mt-20 border-y bg-muted/40">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="max-w-2xl">
            <h2 id="features-title" className="font-serif text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              {t("featuresTitle")}
            </h2>
            <p className="mt-3 text-lg text-muted-foreground">{t("featuresBody")}</p>
          </div>
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ key, icon: Icon }) => (
              <li key={key} className="rounded-2xl border bg-card p-6">
                <span className="grid size-10 place-items-center rounded-xl bg-brand/12 text-brand">
                  <Icon aria-hidden className="size-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold">{t(`features.${key}.title`)}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{t(`features.${key}.body`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby="steps-title" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 id="steps-title" className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
          {t("stepsTitle")}
        </h2>
        <ol className="mt-10 grid gap-8 md:grid-cols-3">
          {STEPS.map(({ key, icon: Icon }, i) => (
            <li key={key} className="relative">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-full bg-foreground text-sm font-semibold text-background tabular-nums">
                  {i + 1}
                </span>
                <Icon aria-hidden className="size-5 text-brand" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">{t(`steps.${key}.title`)}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{t(`steps.${key}.body`)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Open library */}
      <section aria-labelledby="sources-title" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="rounded-3xl border bg-card p-8 sm:p-10">
          <h2 id="sources-title" className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("sourcesTitle")}
          </h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">{t("sourcesBody")}</p>
          {/* The list follows the page's direction; each name stays left-to-right. */}
          <ul className="mt-6 flex flex-wrap gap-2">
            {SOURCES.map((s) => (
              <li key={s} dir="ltr" className="rounded-full border bg-background px-3 py-1.5 text-sm">
                {s}
              </li>
            ))}
          </ul>
          <Button variant="link" className="mt-4 px-0" asChild>
            <Link href="/explore">
              {t("browse")}
              <Arrow aria-hidden />
            </Link>
          </Button>
        </div>
      </section>

      {/* Final call */}
      <section className="bg-foreground text-background">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-serif text-3xl font-semibold tracking-tight text-balance">{t("ctaTitle")}</h2>
            <p className="mt-2 text-background/70">{t("ctaBody")}</p>
          </div>
          <Button size="lg" variant="secondary" className="h-12 px-6 text-base" asChild>
            <Link href={start}>
              {signedIn ? t("openApp") : t("start")}
              <Arrow aria-hidden />
            </Link>
          </Button>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:px-6">
        <p>{t("footer")}</p>
        <nav className="flex gap-5">
          <Link href="/privacy" className="hover:text-foreground">
            {t("privacy")}
          </Link>
          <Link href="/terms" className="hover:text-foreground">
            {t("terms")}
          </Link>
        </nav>
      </footer>
    </>
  );
}
