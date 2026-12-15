import { cn } from "@/lib/cn";
import { coverArt } from "../model/cover-art";

const VERTICAL_TITLE = { lg: "text-[24cqw]", md: "text-[16cqw]", sm: "text-[12cqw]" } as const;
const HORIZONTAL_TITLE = { lg: "text-[16cqw]", md: "text-[12.5cqw]", sm: "text-[10cqw]" } as const;

type GeneratedCoverProps = {
  title: string;
  author: string | null;
};

/** A designed cover for books that ship without one: the palette and layout
 *  come from the title, so a book keeps the same face on every visit. */
export function GeneratedCover({ title, author }: GeneratedCoverProps) {
  const { palette, orientation, titleSize } = coverArt(title, author);

  return (
    <div
      aria-hidden
      className="@container absolute inset-0 overflow-hidden"
      style={{ background: `linear-gradient(168deg, ${palette.top}, ${palette.bottom})`, color: palette.ink }}
    >
      {orientation === "vertical" ? (
        <>
          <p
            lang="ja"
            className={cn(
              "absolute top-[11cqw] right-[11cqw] m-0 max-h-[70%] overflow-hidden border-l pl-[3.5cqw] font-jp leading-[1.2] font-medium tracking-[0.14em] [writing-mode:vertical-rl]",
              VERTICAL_TITLE[titleSize],
            )}
            style={{ borderColor: palette.rule }}
          >
            {title}
          </p>
          {author ? (
            <p
              lang="ja"
              className="absolute bottom-[10cqw] left-[11cqw] m-0 max-h-[46%] overflow-hidden font-jp text-[7.5cqw] leading-none tracking-[0.2em] opacity-85 [writing-mode:vertical-rl]"
            >
              {author}
            </p>
          ) : null}
          <span
            className="absolute bottom-[10cqw] right-[11cqw] h-[7cqw] w-[7cqw] rounded-[1px] border"
            style={{ borderColor: palette.rule }}
          />
        </>
      ) : (
        <div
          className="absolute inset-[7cqw] flex flex-col items-center justify-center gap-[6cqw] border px-[7cqw] text-center"
          style={{ borderColor: palette.rule }}
        >
          <p
            className={cn(
              "m-0 line-clamp-5 leading-[1.15] font-medium tracking-[-0.01em] text-balance",
              HORIZONTAL_TITLE[titleSize],
            )}
          >
            {title}
          </p>
          <span className="h-px w-[18cqw]" style={{ background: palette.rule }} />
          {author ? (
            <p className="m-0 line-clamp-2 text-[7.5cqw] leading-[1.3] opacity-85">{author}</p>
          ) : null}
        </div>
      )}
    </div>
  );
}
