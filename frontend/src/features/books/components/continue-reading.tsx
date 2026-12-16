import Link from "next/link";
import { chapterName, lastOpenedLabel, progressLabel } from "../model/book-meta";
import type { Book } from "../types";
import { BookCover } from "./book-cover";
import { ProgressBar } from "./book-progress";

type ContinueReadingProps = {
  book: Book;
  now: number;
};

export function ContinueReading({ book, now }: ContinueReadingProps) {
  const href = `/reader/${book.id}`;
  const chapters = book.chapterTitles.length;
  const chapterTitle = chapterName(book.chapterTitles, book.position.chapter);

  return (
    <section
      aria-labelledby="continue-reading"
      className="grid grid-cols-[104px_minmax(0,1fr)] items-center gap-x-6 gap-y-5 rounded-[var(--radius-panel)] bg-wash p-5 sm:grid-cols-[148px_minmax(0,1fr)] sm:gap-x-10 sm:p-8 lg:grid-cols-[168px_minmax(0,1fr)] lg:px-10"
    >
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden
        className="block transition-transform duration-200 ease-out motion-safe:hover:-translate-y-1"
      >
        <BookCover title={book.title} author={book.author} cover={book.cover} />
      </Link>

      <div className="flex min-w-0 flex-col">
        <h2 id="continue-reading" className="m-0 text-[15px] font-normal text-muted">
          Continue reading
        </h2>
        <p
          lang="ja"
          className="m-0 mt-2 font-jp text-[26px] leading-[1.2] font-medium tracking-[0.01em] sm:text-[38px]"
        >
          {book.title}
        </p>
        {book.author ? (
          <p lang="ja" className="m-0 mt-1.5 font-jp text-[16px] text-muted sm:text-[18px]">
            {book.author}
          </p>
        ) : null}

        <div className="mt-5 flex max-w-[360px] items-center gap-3 sm:mt-7">
          <ProgressBar progress={book.progress} className="h-1 flex-1" />
          <span className="flex-none text-[15px] tabular-nums">{progressLabel(book.progress)}</span>
        </div>
        <p className="m-0 mt-1.5 text-[14px] text-muted">
          {chapters > 1 ? (
            <>
              <span className="tabular-nums">
                Chapter {book.position.chapter + 1} of {chapters}
              </span>
              {chapterTitle ? (
                <>
                  ,{" "}
                  <span lang="ja" className="font-jp">
                    {chapterTitle}
                  </span>
                </>
              ) : null}
              <br />
            </>
          ) : null}
          {lastOpenedLabel(book.lastOpenedAt, now)}
        </p>

        <Link
          href={href}
          className="mt-6 self-start rounded-[var(--radius-control)] bg-accent px-6 py-2.5 text-[15px] text-on-accent no-underline transition-colors hover:bg-accent-hover"
        >
          Continue
        </Link>
      </div>
    </section>
  );
}
