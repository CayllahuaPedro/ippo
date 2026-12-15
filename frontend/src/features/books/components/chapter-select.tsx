"use client";

import { useCallback, useId, useRef, useState } from "react";
import { useDismiss } from "@/hooks/use-dismiss";
import { cn } from "@/lib/cn";

type ChapterSelectProps = {
  titles: string[];
  current: number;
  onGo: (index: number) => void;
};

export function ChapterSelect({ titles, current, onGo }: ChapterSelectProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const go = (index: number) => {
    setOpen(false);
    if (index !== current) onGo(index);
  };

  return (
    <div ref={ref} className="relative min-w-0 flex-none">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`Chapter ${current + 1} of ${titles.length}: ${titles[current]}`}
        onClick={() => setOpen(!open)}
        className={cn(
          "flex h-9 max-w-[16rem] cursor-pointer items-center gap-2 rounded-[var(--radius-control)] px-2.5 text-[14px] text-muted transition-colors hover:bg-wash hover:text-ink",
          open && "bg-wash text-ink",
        )}
      >
        <span className="flex-none tabular-nums">
          {current + 1}/{titles.length}
        </span>
        <span lang="ja" className="hidden min-w-0 truncate font-jp text-ink sm:inline">
          {titles[current]}
        </span>
        <svg aria-hidden viewBox="0 0 20 20" className={cn("size-4 flex-none transition-transform", open && "rotate-180")}>
          <path d="M6 8l4 4 4-4" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label="Contents"
          className="absolute top-full right-0 z-30 mt-2 flex max-h-[min(28rem,calc(100svh-9rem))] w-[min(20rem,calc(100vw-2rem))] flex-col rounded-[var(--radius-panel)] border border-hairline bg-ground shadow-float"
        >
          <p className="m-0 border-b border-hairline px-5 pt-4 pb-3 text-[15px] font-medium">Contents</p>
          <ol className="m-0 list-none overflow-y-auto p-2">
            {titles.map((title, index) => {
              const isCurrent = index === current;
              return (
                <li key={index}>
                  <button
                    type="button"
                    aria-label={`${index + 1} ${title}`}
                    aria-current={isCurrent || undefined}
                    onClick={() => go(index)}
                    className={cn(
                      "flex w-full cursor-pointer items-baseline gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-left transition-colors hover:bg-wash",
                      isCurrent && "bg-tint",
                    )}
                  >
                    <span className={cn("w-6 flex-none text-[13px] text-muted tabular-nums", isCurrent && "text-accent")}>
                      {index + 1}
                    </span>
                    <span lang="ja" className={cn("min-w-0 font-jp text-[15px] leading-snug", isCurrent && "text-accent")}>
                      {title}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}
    </div>
  );
}
