"use client";

import { useId, useRef } from "react";
import { cn } from "@/lib/cn";
import { IconMore } from "@/components/ui/icons";
import { FLAGS } from "../model/flags";
import type { Flag } from "../types";

type CardMenuProps = {
  flag: Flag;
  onEdit: () => void;
  onFlag: (flag: Flag) => void;
  onDelete: () => void;
};

const item =
  "flex w-full cursor-pointer items-center justify-between gap-6 rounded-[6px] px-3 py-2 text-left text-[15px] text-ink transition-colors hover:bg-wash";
const shortcut = "font-[inherit] text-[13px] text-faint";

export function CardMenu({ flag, onEdit, onFlag, onDelete }: CardMenuProps) {
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);
  const choose = (action: () => void) => () => {
    menu.current?.hidePopover?.();
    action();
  };

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label="Card actions"
        className="flex size-9 cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-muted transition-colors hover:bg-wash hover:text-ink"
      >
        <IconMore className="size-5" />
      </button>
      <div
        id={id}
        ref={menu}
        popover="auto"
        className="w-64 rounded-[var(--radius-panel)] border border-hairline bg-ground p-1.5 text-ink shadow-[var(--shadow-float)] supports-[position-area:bottom]:m-0 [position-area:bottom_span-left] [position-try-fallbacks:flip-block]"
      >
        <button type="button" onClick={choose(onEdit)} aria-keyshortcuts="E" className={item}>
          Edit card
          <kbd aria-hidden className={shortcut}>
            E
          </kbd>
        </button>
        <div role="group" aria-label="Flag" className="flex flex-col gap-2 px-3 py-2">
          <span aria-hidden className="text-[13px] text-muted">
            Flag
          </span>
          <div className="flex flex-wrap gap-1.5">
            {FLAGS.map((f) => (
              <button
                key={f.flag}
                type="button"
                aria-label={`${f.name} flag`}
                aria-pressed={flag === f.flag}
                aria-keyshortcuts={`Control+${f.flag}`}
                title={`${f.name} · Ctrl+${f.flag}`}
                onClick={choose(() => onFlag(f.flag))}
                className={cn(
                  "flex size-7 cursor-pointer items-center justify-center rounded-full border-2 border-transparent",
                  flag === f.flag && "border-ink",
                )}
              >
                <span className="size-4 rounded-full" style={{ backgroundColor: f.color }} />
              </button>
            ))}
          </div>
        </div>
        <hr className="my-1 border-0 border-t border-hairline" />
        <button type="button" onClick={choose(onDelete)} aria-keyshortcuts="Control+Delete" className={item}>
          Delete card
          <kbd aria-hidden className={shortcut}>
            Ctrl+Del
          </kbd>
        </button>
      </div>
    </>
  );
}
