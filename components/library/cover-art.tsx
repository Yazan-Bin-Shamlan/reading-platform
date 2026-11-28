import { cn } from "@/lib/utils";

/** A stable hue from a string, so each title keeps its own colour. */
function hue(text: string) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.codePointAt(0)!) % 360;
  return h;
}

/**
 * A cover drawn for an item that has no picture: papers look like the first
 * page of an article, books like a cloth binding in a colour of their own.
 */
export function CoverArt({
  title,
  kind = "book",
  byline,
  label,
  large = false,
}: {
  title: string;
  kind?: "book" | "paper";
  /** Authors and year. */
  byline?: string;
  /** Where it's from (papers): "arXiv", "Europe PMC"… */
  label?: string;
  large?: boolean;
}) {
  if (kind === "paper") {
    const accent = `oklch(0.55 0.11 ${hue(label ?? title)})`;
    return (
      <div className="flex size-full flex-col bg-[#f8f6f1] p-3 text-[#2a2723] dark:bg-[#dcd8cf]">
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-1 rounded-full" style={{ background: accent }} />
          {label && (
            <span dir="ltr" className={cn("truncate font-sans font-semibold tracking-wide uppercase", large ? "text-xs" : "text-[0.6rem]")} style={{ color: accent }}>
              {label}
            </span>
          )}
        </div>
        <p dir="auto" className={cn("mt-2 line-clamp-4 font-serif leading-snug font-semibold", large ? "text-lg" : "text-[0.8rem]")}>
          {title}
        </p>
        {byline && (
          <p dir="auto" className={cn("mt-1 line-clamp-1 text-[#6b665e]", large ? "text-sm" : "text-[0.62rem]")}>
            {byline}
          </p>
        )}
        <div aria-hidden className="mt-auto space-y-1.5 pt-2">
          <span className="block h-px w-full bg-[#2a2723]/15" />
          {[100, 92, 97, 70].map((w, i) => (
            <span key={i} className="block h-1 rounded-full bg-[#2a2723]/10" style={{ width: `${w}%` }} />
          ))}
        </div>
      </div>
    );
  }

  const h = hue(title);
  return (
    <div className="flex size-full p-2" style={{ background: `linear-gradient(160deg, oklch(0.46 0.07 ${h}), oklch(0.34 0.06 ${h}))` }}>
      <div className="flex size-full flex-col items-center justify-center gap-2 rounded-sm border border-[oklch(0.92_0.03_85/0.35)] p-2 text-center text-[oklch(0.95_0.02_85)]">
        <span aria-hidden className="h-px w-6 bg-current opacity-50" />
        <p dir="auto" className={cn("line-clamp-5 font-serif leading-snug font-semibold", large ? "text-lg" : "text-sm")}>
          {title}
        </p>
        {byline && (
          <p dir="auto" className={cn("line-clamp-1 opacity-75", large ? "text-sm" : "text-[0.65rem]")}>
            {byline}
          </p>
        )}
        <span aria-hidden className="h-px w-6 bg-current opacity-50" />
      </div>
    </div>
  );
}
