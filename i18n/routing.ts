import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["ar", "en"],
  defaultLocale: "ar",
  // Always open in Arabic, whatever the browser's language; the language
  // switch (and /en links) give English.
  localeDetection: false,
});

export type Locale = (typeof routing.locales)[number];

export const localeDir = (locale: string): "rtl" | "ltr" =>
  locale === "ar" ? "rtl" : "ltr";
