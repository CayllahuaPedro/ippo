import Link from "next/link";
import { IconBack } from "@/components/ui/icons";
import { progressLabel } from "../model/book-meta";
import { ChapterSelect } from "./chapter-select";

type ReadingBarProps = {
  title: string;
  chapterTitles: string[];
  chapter: number;
  progress: number;
  onGo: (index: number) => void;
  children?: React.ReactNode;
};

export function ReadingBar({ title, chapterTitles, chapter, progress, onGo, children }: ReadingBarProps) {
  return (
    <div className="sticky top-[var(--header-h)] z-20 -mx-4 -mt-6 border-b border-hairline bg-ground/95 backdrop-blur-sm sm:-mx-8 lg:-mx-12 lg:-mt-8">
      <div className="flex h-12 items-center gap-3 px-2 sm:gap-4 sm:px-6 lg:px-10">
        <Link
          href="/reader"
          className="flex h-9 flex-none items-center gap-1 rounded-[var(--radius-control)] pr-2.5 pl-1.5 text-[14px] text-muted no-underline transition-colors hover:bg-wash hover:text-ink"
        >
          <IconBack className="h-5 w-5" />
          <span className="hidden sm:inline">Library</span>
          <span className="sr-only sm:hidden">Back to the library</span>
        </Link>
        <p lang="ja" className="m-0 min-w-0 flex-1 truncate font-jp text-[15px] font-medium">
          {title}
        </p>
        {chapterTitles.length > 1 ? (
          <ChapterSelect titles={chapterTitles} current={chapter} onGo={onGo} />
        ) : null}
        <span className="flex-none text-[14px] text-muted tabular-nums">{progressLabel(progress)}</span>
        {children}
      </div>
      <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5">
        <span
          className="absolute inset-y-0 left-0 bg-accent transition-[width] duration-300"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </span>
    </div>
  );
}
