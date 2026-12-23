import { cn } from "@/lib/cn";
import { pitchContour } from "../model/pitch";

/** Draws the pitch contour per mora: an overline over the high stretch and a tick where it drops. */
export function PitchReading({
  kana,
  accent,
  className,
}: {
  kana: string;
  accent: number | null;
  className?: string;
}) {
  if (accent === null) {
    return (
      <span lang="ja" className={cn("font-jp", className)}>
        {kana}
      </span>
    );
  }

  return (
    <span lang="ja" className={cn("inline-flex font-jp", className)}>
      {pitchContour(kana, accent).map(({ mora, high, drop }, index) => (
        <span
          key={index}
          data-mora={drop ? "drop" : high ? "high" : "low"}
          className={cn(
            "relative border-t-[1.5px] pt-[2px]",
            high ? "border-current" : "border-transparent",
            drop && "after:absolute after:-top-[1.5px] after:right-0 after:h-[0.55em] after:w-[1.5px] after:bg-current after:content-['']",
          )}
        >
          {mora}
        </span>
      ))}
    </span>
  );
}
