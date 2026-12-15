import { useCallback, useId, useRef, useState } from "react";
import { IconMore } from "@/components/ui/icons";
import { useDismiss } from "@/hooks/use-dismiss";
import { cn } from "@/lib/cn";

type BookMenuProps = {
  title: string;
  onDelete: () => void;
};

type MenuState = "closed" | "open" | "confirming";

const actionClass =
  "cursor-pointer rounded-[var(--radius-control)] px-3.5 py-2 text-[14px] transition-colors";

export function BookMenu({ title, onDelete }: BookMenuProps) {
  const [state, setState] = useState<MenuState>("closed");
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const close = useCallback(() => setState("closed"), []);
  useDismiss(ref, state !== "closed", close);

  return (
    <div ref={ref} className="relative flex-none">
      <button
        type="button"
        aria-label={`More for ${title}`}
        aria-haspopup="menu"
        aria-expanded={state !== "closed"}
        aria-controls={state === "closed" ? undefined : menuId}
        onClick={() => setState(state === "closed" ? "open" : "closed")}
        className={cn(
          "-mr-1.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-muted transition-colors hover:bg-wash hover:text-ink",
          state !== "closed" && "bg-wash text-ink",
        )}
      >
        <IconMore className="h-[18px] w-[18px]" />
      </button>

      {state === "open" ? (
        <div
          id={menuId}
          role="menu"
          aria-label={title}
          className="absolute top-full right-0 z-20 mt-1 w-[13.5rem] rounded-[var(--radius-panel)] border border-hairline bg-ground p-1.5 shadow-float"
        >
          <button
            type="button"
            role="menuitem"
            autoFocus
            onClick={() => setState("confirming")}
            className="w-full cursor-pointer rounded-[var(--radius-control)] px-3 py-2 text-left text-[14px] transition-colors hover:bg-wash"
          >
            Delete from this device
          </button>
        </div>
      ) : null}

      {state === "confirming" ? (
        <div
          id={menuId}
          role="group"
          aria-label={`Delete ${title}?`}
          className="absolute top-full right-0 z-20 mt-1 flex w-[16rem] flex-col gap-3 rounded-[var(--radius-panel)] border border-hairline bg-ground p-4 shadow-float"
        >
          <p className="m-0 text-[14px] leading-[1.5]">
            Delete{" "}
            <span lang="ja" className="font-jp font-medium">
              {title}
            </span>{" "}
            from this device? Your place in it goes too.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={close}
              className={cn(actionClass, "text-muted hover:bg-wash hover:text-ink")}
            >
              Cancel
            </button>
            <button
              type="button"
              autoFocus
              onClick={() => {
                close();
                onDelete();
              }}
              className={cn(actionClass, "bg-accent text-on-accent hover:bg-accent-hover")}
            >
              Delete
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
