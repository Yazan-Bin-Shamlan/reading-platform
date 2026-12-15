export const themes = ["light", "dark"] as const;
export type Theme = (typeof themes)[number];
export type ThemeChoice = Theme | "system";

export const THEME_COOKIE = "theme";
/** What a first visit gets, whatever the device's own setting. */
export const DEFAULT_THEME: Theme = "light";
export const isDarkTheme = (t: Theme) => t === "dark";

/** Themes that no longer exist, mapped to the closest one so a saved choice still applies. */
export const RETIRED_THEMES: Record<string, Theme> = { sepia: "light", black: "dark" };

/**
 * Runs in <head> before first paint: reads the saved choice from the cookie
 * (light when nothing is saved: the platform opens in day mode), resolves
 * "system", and puts the theme class on <html>. No flash, no
 * hydration mismatch. Keep in sync with applyTheme() in use-theme.ts.
 */
export const themeScript = `(function(){try{var a=${JSON.stringify(themes)};var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=([^;]*)/);var c=m?decodeURIComponent(m[1]):"light";var r=${JSON.stringify(RETIRED_THEMES)};if(r[c])c=r[c];if(a.indexOf(c)<0&&c!=="system")c="light";var t=c==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):c;var d=document.documentElement;d.classList.remove.apply(d.classList,a);d.classList.add(t);d.dataset.themeChoice=c;d.style.colorScheme=t==="dark"?"dark":"light"}catch(e){}})()`;
