import { cn } from "@/lib/cn";
import { useCoverUrl } from "../hooks/use-cover-url";
import type { StoredCover } from "../types";
import { GeneratedCover } from "./generated-cover";

type BookCoverProps = {
  title: string;
  author: string | null;
  cover: StoredCover | null;
  className?: string;
};

export function BookCover({ title, author, cover, className }: BookCoverProps) {
  const url = useCoverUrl(cover);

  return (
    <div
      className={cn(
        "relative aspect-[2/3] overflow-hidden rounded-[3px_7px_7px_3px] bg-wash shadow-book",
        className,
      )}
    >
      {url ? (
        <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <GeneratedCover title={title} author={author} />
      )}
      <span aria-hidden className="book-spine" />
    </div>
  );
}
