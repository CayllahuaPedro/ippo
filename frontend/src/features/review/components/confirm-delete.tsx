import { cn } from "@/lib/cn";
import { outline } from "./styles";

type ConfirmDeleteProps = {
  word: string;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDelete({ word, busy, onConfirm, onCancel }: ConfirmDeleteProps) {
  return (
    <div className="flex flex-col gap-5">
      <p className="text-[15px] leading-[1.6] text-muted">
        <span lang="ja" className="font-jp text-ink">
          {word}
        </span>{" "}
        leaves your decks and stops coming up for review. Its past reviews still count in your stats, and mining
        the word again brings it back.
      </p>
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onCancel} className={outline} autoFocus>
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={cn(
            "flex cursor-pointer items-center justify-center rounded-[var(--radius-control)] bg-[var(--flag-1)] px-5 py-2.5 text-[15px] text-white transition-opacity hover:opacity-90",
            "disabled:opacity-60",
          )}
        >
          Delete
        </button>
      </div>
    </div>
  );
}
