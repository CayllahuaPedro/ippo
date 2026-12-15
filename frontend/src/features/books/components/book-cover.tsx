import { cn } from "@/lib/cn";
import { useCoverUrl } from "../hooks/use-cover-url";
import type { StoredCover } from "../types";

type BookCoverProps = {
  title: string;
  cover: StoredCover | null;
  className?: string;
};

/** The EPUB's own cover when it has one; otherwise the title's first
 *  character set like a spine label, so every book is still recognisable. */
export function BookCover({ title, cover, className }: BookCoverProps) {
  const url = useCoverUrl(cover);

  return (
    <div
      className={cn(
        "relative aspect-[2/3] overflow-hidden rounded-[4px] border border-hairline bg-wash",
        className,
      )}
    >
      {url ? (
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <span
          aria-hidden
          lang="ja"
          className="absolute inset-0 flex items-center justify-center font-jp text-[28px] text-muted"
        >
          {Array.from(title)[0] ?? "本"}
        </span>
      )}
    </div>
  );
}
