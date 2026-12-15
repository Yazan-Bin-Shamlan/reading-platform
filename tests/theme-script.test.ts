import { describe, expect, it } from "vitest";
import { themeScript } from "@/lib/preferences/themes";

// Runs the inline <head> script against a fake document.
function run(cookie: string, prefersDark = false) {
  const classes = new Set<string>();
  const html = {
    classList: {
      add: (c: string) => classes.add(c),
      remove: (...c: string[]) => c.forEach((x) => classes.delete(x)),
    },
    dataset: {} as Record<string, string>,
    style: {} as Record<string, string>,
  };
  new Function("document", "matchMedia", themeScript)(
    { cookie, documentElement: html },
    () => ({ matches: prefersDark }),
  );
  return { classes: [...classes], choice: html.dataset.themeChoice, scheme: html.style.colorScheme };
}

describe("theme script", () => {
  it("applies the saved theme", () => {
    expect(run("theme=dark")).toEqual({ classes: ["dark"], choice: "dark", scheme: "dark" });
    expect(run("a=1; theme=light", true)).toEqual({ classes: ["light"], choice: "light", scheme: "light" });
  });

  it("maps the retired sepia and black themes to light and dark", () => {
    expect(run("theme=sepia")).toEqual({ classes: ["light"], choice: "light", scheme: "light" });
    expect(run("theme=black")).toEqual({ classes: ["dark"], choice: "dark", scheme: "dark" });
  });

  it("opens in light mode when nothing is saved, even on a dark device", () => {
    expect(run("", true)).toEqual({ classes: ["light"], choice: "light", scheme: "light" });
  });

  it("still follows the device when that was chosen", () => {
    expect(run("theme=system", true).classes).toEqual(["dark"]);
    expect(run("theme=system", false).classes).toEqual(["light"]);
  });

  it("ignores unknown values", () => {
    expect(run("theme=<script>", true).choice).toBe("light");
  });
});
