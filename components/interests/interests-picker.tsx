"use client";

import { Check, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { interestIds, type InterestId } from "@/lib/interests";
import { cn } from "@/lib/utils";

/** Chips for picking reading interests; saving refreshes the page's suggestions. */
export function InterestsPicker({ initial = [], variant = "ask" }: { initial?: InterestId[]; variant?: "ask" | "settings" }) {
  const t = useTranslations("interests");
  const router = useRouter();
  const [picked, setPicked] = useState<InterestId[]>(initial);
  const [saving, setSaving] = useState(false);
  const changed = picked.length !== initial.length || picked.some((p) => !initial.includes(p));

  const toggle = (id: InterestId) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const save = async () => {
    if (!picked.length) return toast.error(t("pickOne"));
    setSaving(true);
    try {
      const res = await fetch("/api/interests", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ interests: picked }),
      });
      if (!res.ok) throw new Error(String(res.status));
      if (variant === "settings") toast.success(t("saved"));
      router.refresh();
    } catch {
      toast.error(t("error"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <ul className="flex flex-wrap gap-2" aria-label={t("title")}>
        {interestIds.map((id) => {
          const on = picked.includes(id);
          return (
            <li key={id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggle(id)}
                className={cn(
                  "inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors",
                  on ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-accent",
                )}
              >
                {on && <Check aria-hidden className="size-4" />}
                {t(`items.${id}`)}
              </button>
            </li>
          );
        })}
      </ul>
      <div>
        <Button size={variant === "ask" ? "lg" : "default"} onClick={save} disabled={saving || (variant === "settings" && !changed)}>
          {saving && <Loader2 aria-hidden className="animate-spin" />}
          {t(variant === "ask" ? "save" : "update")}
        </Button>
      </div>
    </div>
  );
}
