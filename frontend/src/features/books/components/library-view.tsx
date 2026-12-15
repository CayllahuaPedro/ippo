import { cn } from "@/lib/cn";
import type { ImportState, LibraryStatus } from "../hooks/use-library";
import { shelfOf } from "../model/shelf";
import type { Book } from "../types";
import { BookTile } from "./book-tile";
import { ContinueReading } from "./continue-reading";
import { DropOverlay } from "./drop-overlay";
import { EmptyLibrary } from "./empty-library";
import { ImportButton } from "./import-button";

type LibraryViewProps = {
  status: LibraryStatus;
  books: Book[];
  importState: ImportState;
  dragging: boolean;
  now: number;
  onImport: (files: File[]) => void;
  onRemove: (id: string) => void;
};

export function LibraryView({
  status,
  books,
  importState,
  dragging,
  now,
  onImport,
  onRemove,
}: LibraryViewProps) {
  const importing = importState.status === "importing";
  const shelf = shelfOf(books);
  const empty = status === "ready" && books.length === 0;

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-10 px-4 pt-8 pb-28 sm:px-8 lg:px-12 lg:pt-12 lg:pb-16">
      <header className="flex items-end justify-between gap-6">
        <div className="min-w-0">
          <h1 className="m-0 text-[32px] leading-tight font-medium tracking-[-0.01em] sm:text-[40px]">
            Library
          </h1>
          <p className="m-0 mt-2 text-[15px] text-muted">Books you import stay in this browser.</p>
        </div>
        <ImportButton onImport={onImport} disabled={importing} variant={empty ? "outline" : "primary"} />
      </header>

      <p
        role="status"
        aria-live="polite"
        className={cn("m-0 -mt-4 text-[15px] empty:hidden", importState.status === "idle" && "sr-only")}
      >
        {importState.status === "importing" ? (
          <span className="text-muted">
            Importing{" "}
            <span lang="ja" className="font-jp text-ink">
              {importState.name}
            </span>
            …
          </span>
        ) : null}
        {importState.status === "failed" ? (
          <>
            Could not import <span className="font-medium">{importState.name}</span>.{" "}
            <span className="text-muted">{importState.message}</span>
          </>
        ) : null}
      </p>

      {status === "loading" ? <p className="m-0 text-[15px] text-muted">Opening your library…</p> : null}
      {status === "failed" ? (
        <p className="m-0 text-[15px] text-muted">
          This browser would not open the library storage. Private windows sometimes block it.
        </p>
      ) : null}

      {empty ? <EmptyLibrary importing={importing} onImport={onImport} /> : null}

      {shelf.current ? <ContinueReading book={shelf.current} now={now} /> : null}

      {status === "ready" && books.length > 0 ? (
        <section aria-labelledby="your-library" className="flex flex-col gap-8">
          <div className="flex items-baseline justify-between gap-4 border-b border-hairline pb-3">
            <h2 id="your-library" className="m-0 text-[22px] leading-[1.25] font-medium">
              Your library
            </h2>
            <span className="text-[14px] text-muted tabular-nums">
              {books.length} {books.length === 1 ? "book" : "books"}
            </span>
          </div>
          <ul className="m-0 grid list-none grid-cols-2 gap-x-5 gap-y-10 p-0 sm:grid-cols-3 sm:gap-x-8 md:grid-cols-4 lg:grid-cols-5">
            {shelf.books.map((book) => (
              <BookTile key={book.id} book={book} onRemove={onRemove} />
            ))}
          </ul>
        </section>
      ) : null}

      {dragging ? <DropOverlay /> : null}
    </div>
  );
}
