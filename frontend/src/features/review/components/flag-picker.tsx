import { cn } from "@/lib/cn";
import { FLAGS } from "../model/flags";
import type { Flag } from "../types";

type FlagPickerProps = {
  flag: Flag;
  onPick: (flag: Exclude<Flag, 0>) => void;
  /** The review session flags with Ctrl+1 to Ctrl+7; the browser has no shortcuts. */
  shortcuts?: boolean;
};

export function FlagPicker({ flag, onPick, shortcuts = false }: FlagPickerProps) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {FLAGS.map((f) => (
        <button
          key={f.flag}
          type="button"
          aria-label={`${f.name} flag`}
          aria-pressed={flag === f.flag}
          aria-keyshortcuts={shortcuts ? `Control+${f.flag}` : undefined}
          title={shortcuts ? `${f.name} · Ctrl+${f.flag}` : f.name}
          onClick={() => onPick(f.flag)}
          className={cn(
            "flex size-7 cursor-pointer items-center justify-center rounded-full border-2 border-transparent",
            flag === f.flag && "border-ink",
          )}
        >
          <span className="size-4 rounded-full" style={{ backgroundColor: f.color }} />
        </button>
      ))}
    </div>
  );
}
