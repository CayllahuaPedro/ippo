import { IconCheck, IconUndo } from "@/components/ui/icons";
import type { WordState } from "@/features/reader";
import { secondaryAction, secondaryActionIcon } from "./secondary-action";

export function KnownButton({ state, onToggle }: { state: WordState; onToggle: () => void }) {
  if (state === "learning") return null;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-keyshortcuts="K"
      className={secondaryAction}
    >
      {state === "known" ? (
        <IconUndo className={secondaryActionIcon} />
      ) : (
        <IconCheck className={secondaryActionIcon} />
      )}
      {state === "known" ? "Mark as unknown" : "Mark as known"}
      <kbd aria-hidden className="ml-auto hidden rounded-[4px] border border-hairline px-1.5 font-[inherit] text-[12px] leading-[1.5] text-muted lg:inline">
        K
      </kbd>
    </button>
  );
}
