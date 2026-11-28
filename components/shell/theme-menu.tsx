"use client";

import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "@/hooks/use-theme";
import { Button } from "@/components/ui/button";
import { isDarkTheme } from "@/lib/preferences/themes";

/** One tap switches between light and dark (sepia and black stay in the reader's display settings). */
export function ThemeMenu() {
  const t = useTranslations("theme");
  const { resolvedTheme, setTheme } = useTheme();
  const dark = isDarkTheme(resolvedTheme);
  const next = dark ? "light" : "dark";

  return (
    <Button variant="ghost" size="icon" aria-label={`${t("label")}: ${t(next)}`} title={t(next)} onClick={() => setTheme(next)}>
      {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
    </Button>
  );
}
