import Link from "next/link";
import { useState } from "react";
import { lastOpenedLabel, progressLabel } from "../model/book-meta";
import type { Book } from "../types";
import { BookCover } from "./book-cover";

type BookRowProps = {
  book: Book;
  now: number;
  onRemove: (id: string) => void;
};

const FORMAT_LABELS = { epub: "EPUB", txt: "Plain text" } as const;

export function BookRow({ book, now, onRemove }: BookRowProps) {
  const [confirming, setConfirming] = useState(false);
  const href = `/reader/${book.id}`;
  const chapters = book.chapterTitles.length;
  const started = book.lastOpenedAt !== null;

  return (
    <li className="grid grid-cols-[64px_minmax(0,1fr)] gap-x-5 gap-y-4 border-b border-hairline py-6 sm:grid-cols-[80px_minmax(0,1fr)_auto] sm:gap-x-8">
      <Link href={href} tabIndex={-1} aria-hidden className="block self-start">
        <BookCover title={book.title} cover={book.cover} />
      </Link>

      <div className="flex min-w-0 flex-col gap-1">
        <h2 lang="ja" className="font-jp text-[21px] leading-[1.4] font-medium">
          <Link href={href} className="no-underline transition-colors hover:text-accent">
            {book.title}
          </Link>
        </h2>
        {book.author ? (
          <p lang="ja" className="font-jp text-[15px] text-muted">
            {book.author}
          </p>
        ) : null}

        <div className="mt-3 flex items-center gap-3">
          <span aria-hidden className="relative h-1 w-full max-w-[200px] bg-track">
            <span
              className="absolute inset-y-0 left-0 bg-accent"
              style={{ width: `${Math.round(book.progress * 100)}%` }}
            />
          </span>
          <span className="flex-none text-[14px] tabular-nums">{progressLabel(book.progress)} read</span>
        </div>
        <p className="text-[14px] text-muted">
          {lastOpenedLabel(book.lastOpenedAt, now)} · {FORMAT_LABELS[book.format]} ·{" "}
          <span className="tabular-nums">{chapters}</span> {chapters === 1 ? "chapter" : "chapters"}
        </p>
      </div>

      <div className="col-span-2 flex flex-wrap items-center gap-2.5 sm:col-span-1 sm:flex-col sm:items-end sm:self-center">
        {confirming ? (
          <div role="group" aria-label={`Remove ${book.title}?`} className="flex items-center gap-2.5">
            <span className="text-[14px] text-muted">Remove from this device?</span>
            <button
              type="button"
              onClick={() => onRemove(book.id)}
              className="cursor-pointer rounded-[var(--radius-control)] border border-accent bg-ground px-4 py-2 text-[15px] text-accent transition-colors hover:bg-tint"
            >
              Remove
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="cursor-pointer rounded-[var(--radius-control)] px-3 py-2 text-[15px] text-muted transition-colors hover:bg-wash hover:text-ink"
            >
              Keep
            </button>
          </div>
        ) : (
          <>
            <Link
              href={href}
              className="rounded-[var(--radius-control)] border border-accent bg-ground px-5 py-2.5 text-[15px] whitespace-nowrap text-accent no-underline transition-colors hover:bg-tint"
            >
              {started ? "Continue reading" : "Start reading"}
            </Link>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              aria-label={`Remove ${book.title}`}
              className="cursor-pointer rounded-[var(--radius-control)] px-3 py-2 text-[14px] text-muted transition-colors hover:bg-wash hover:text-ink"
            >
              Remove
            </button>
          </>
        )}
      </div>
    </li>
  );
}
