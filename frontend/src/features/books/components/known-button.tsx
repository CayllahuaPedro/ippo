import { IconCheck, IconUndo } from "@/components/ui/icons";
import type { WordState } from "@/features/reader";

export function KnownButton({ state, onToggle }: { state: WordState; onToggle: () => void }) {
  if (state === "learning") return null;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-keyshortcuts="K"
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-control)] border border-accent bg-ground px-5 py-2.5 text-[15px] whitespace-nowrap text-accent transition-colors hover:bg-tint"
    >
      {state === "known" ? (
        <IconUndo className="h-[18px] w-[18px] flex-none" />
      ) : (
        <IconCheck className="h-[18px] w-[18px] flex-none" />
      )}
      {state === "known" ? "Mark as unknown" : "Mark as known"}
      <kbd aria-hidden className="ml-1 hidden font-[inherit] text-[13px] opacity-70 lg:inline">
        K
      </kbd>
    </button>
  );
}
