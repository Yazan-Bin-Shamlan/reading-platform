import { getTranslations } from "next-intl/server";
import { LandingHeader } from "@/components/landing/landing-header";
import { getUser } from "@/lib/auth";

/** Public pages for visitors: a light header, no app navigation. */
export default async function MarketingLayout({ children }: LayoutProps<"/[locale]">) {
  const t = await getTranslations("nav");
  const user = await getUser();
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:shadow"
      >
        {t("skip")}
      </a>
      <LandingHeader signedIn={Boolean(user)} />
      <main id="main">{children}</main>
    </>
  );
}
