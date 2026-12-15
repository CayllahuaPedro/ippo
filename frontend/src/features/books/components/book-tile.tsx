import Link from "next/link";
import { bookBadge } from "../model/shelf";
import type { Book } from "../types";
import { BookCover } from "./book-cover";
import { BookMenu } from "./book-menu";
import { BookState } from "./book-progress";

type BookTileProps = {
  book: Book;
  onRemove: (id: string) => void;
};

export function BookTile({ book, onRemove }: BookTileProps) {
  const href = `/reader/${book.id}`;

  return (
    <li className="group flex min-w-0 flex-col gap-3">
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden
        className="block transition-transform duration-200 ease-out motion-safe:group-hover:-translate-y-1"
      >
        <BookCover title={book.title} author={book.author} cover={book.cover} />
      </Link>

      <div className="relative flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <h3 lang="ja" className="m-0 line-clamp-2 font-jp text-[15px] leading-[1.45] font-medium">
            <Link href={href} className="no-underline transition-colors hover:text-accent">
              {book.title}
            </Link>
          </h3>
          {book.author ? (
            <p lang="ja" className="m-0 mt-0.5 truncate font-jp text-[13px] text-muted">
              {book.author}
            </p>
          ) : null}
        </div>
        <BookMenu title={book.title} onDelete={() => onRemove(book.id)} />
      </div>

      <BookState badge={bookBadge(book)} />
    </li>
  );
}
