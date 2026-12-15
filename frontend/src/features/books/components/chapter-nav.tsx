import { cn } from "@/lib/cn";

type ChapterNavProps = {
  titles: string[];
  current: number;
  onGo: (index: number) => void;
};

const linkClass =
  "flex min-w-0 flex-1 cursor-pointer flex-col gap-1 rounded-[var(--radius-control)] border border-hairline px-4 py-3 text-left transition-colors hover:border-accent hover:bg-tint";

export function ChapterNav({ titles, current, onGo }: ChapterNavProps) {
  const previous = current > 0 ? current - 1 : null;
  const next = current < titles.length - 1 ? current + 1 : null;

  return (
    <nav aria-label="Chapters" className="flex flex-col gap-3 border-t border-hairline pt-6 sm:flex-row">
      {previous !== null ? (
        <button type="button" onClick={() => onGo(previous)} className={linkClass}>
          <span className="text-[14px] text-muted">Previous chapter</span>
          <span lang="ja" className="truncate font-jp text-[16px]">
            {titles[previous]}
          </span>
        </button>
      ) : (
        <span className="hidden flex-1 sm:block" />
      )}
      {next !== null ? (
        <button type="button" onClick={() => onGo(next)} className={cn(linkClass, "sm:items-end sm:text-right")}>
          <span className="text-[14px] text-muted">Next chapter</span>
          <span lang="ja" className="max-w-full truncate font-jp text-[16px]">
            {titles[next]}
          </span>
        </button>
      ) : (
        <p className="flex-1 self-center text-[15px] text-muted sm:text-right">End of the book</p>
      )}
    </nav>
  );
}

export function ChapterSelect({ titles, current, onGo }: ChapterNavProps) {
  return (
    <label className="flex min-w-0 items-center gap-3 text-[14px] text-muted">
      <span className="flex-none">Chapter</span>
      <select
        value={current}
        onChange={(event) => onGo(Number(event.currentTarget.value))}
        className="min-w-0 max-w-[22rem] cursor-pointer truncate rounded-[var(--radius-control)] border border-hairline bg-ground px-3 py-1.5 font-jp text-[14px] text-ink hover:border-accent"
      >
        {titles.map((title, index) => (
          <option key={index} value={index}>
            {index + 1}. {title}
          </option>
        ))}
      </select>
    </label>
  );
}
