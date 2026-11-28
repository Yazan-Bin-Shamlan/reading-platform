import { useTranslations } from "next-intl";
import { BrandMark } from "@/components/shell/brand-mark";
import { LanguageSwitch } from "@/components/shell/language-switch";
import { ThemeMenu } from "@/components/shell/theme-menu";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export function LandingHeader({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations("landing");
  return (
    <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/65">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <BrandMark />
        <nav aria-label={t("navLabel")} className="ms-6 hidden items-center gap-1 md:flex">
          <Button variant="ghost" size="sm" asChild>
            <a href="#features">{t("navFeatures")}</a>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/explore">{t("navLibrary")}</Link>
          </Button>
        </nav>
        <div className="ms-auto flex items-center gap-1">
          <LanguageSwitch />
          <ThemeMenu />
          <Button size="sm" className="ms-1" asChild>
            <Link href={signedIn ? "/" : "/sign-in"}>{signedIn ? t("openApp") : t("signIn")}</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
