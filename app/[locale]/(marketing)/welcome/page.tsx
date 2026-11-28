import { getTranslations } from "next-intl/server";
import { LandingPage } from "@/components/landing/landing-page";
import { getUser } from "@/lib/auth";

export async function generateMetadata({ params }: PageProps<"/[locale]/welcome">) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "landing" });
  return { title: { absolute: t("metaTitle") }, description: t("subtitle") };
}

export default async function WelcomePage() {
  return <LandingPage signedIn={Boolean(await getUser())} />;
}
