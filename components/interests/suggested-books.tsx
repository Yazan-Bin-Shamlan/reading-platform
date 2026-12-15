import { Settings2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Shelf } from "@/components/explore/item-card";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { cleanInterests } from "@/lib/interests";
import { toCard } from "@/lib/sources/card";
import { recommend } from "@/lib/sources/recommend";
import { InterestsPicker } from "./interests-picker";

/**
 * Asks a reader for their interests the first time, then suggests free books
 * on each of them (saved on their profile, so it follows them everywhere).
 */
export async function SuggestedBooks({ userId }: { userId: string }) {
  const t = await getTranslations("interests");
  const locale = (await getLocale()) === "ar" ? "ar" : "en";
  const profile = await db.profile.findUnique({ where: { id: userId }, select: { interests: true } });
  const interests = cleanInterests(profile?.interests ?? []);

  if (!interests.length) {
    return (
      <section aria-labelledby="interests-title" className="rounded-3xl border bg-card p-6 sm:p-8">
        <h2 id="interests-title" className="font-serif text-2xl font-semibold">
          {t("title")}
        </h2>
        <p className="mt-2 mb-6 max-w-xl text-muted-foreground">{t("body")}</p>
        <InterestsPicker />
      </section>
    );
  }

  const shelves = await Promise.all(interests.map(async (id) => ({ id, items: (await recommend(id, locale)).map((r) => toCard(r)) })));
  return (
    <div className="flex flex-col gap-10">
      {shelves
        .filter((s) => s.items.length)
        .map((s) => (
          <Shelf key={s.id} title={t("suggested", { interest: t(`items.${s.id}`) })} items={s.items} />
        ))}
      <Button variant="ghost" size="sm" className="self-start" asChild>
        <Link href="/settings#interests">
          <Settings2 aria-hidden />
          {t("edit")}
        </Link>
      </Button>
    </div>
  );
}
