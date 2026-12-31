import { IconBook, IconChat, IconTranslate } from "@/components/ui/icons";
import { tutorAvailable } from "@/features/tutor";
import { cn } from "@/lib/cn";
import type { SelectionView } from "../model/selection-state";

type SelectionTabsProps = {
  view: SelectionView;
  desktop: boolean;
  onShow: (view: "look-up" | "translate") => void;
  onExplain: () => void;
};

export function SelectionTabs({ view, desktop, onShow, onExplain }: SelectionTabsProps) {
  const bar = view === "bar";
  const action = (current: boolean) =>
    cn(
      "flex cursor-pointer items-center gap-1.5 text-[14px] whitespace-nowrap transition-colors hover:text-ink",
      desktop ? "" : "h-11 flex-1 justify-center",
      bar && desktop && "h-8 rounded-[6px] px-2.5 text-muted hover:bg-wash",
      bar && !desktop && "text-muted",
      !bar && "-mb-px border-b-2 px-1.5",
      !bar && desktop && "h-[38px]",
      !bar && (current ? "border-accent font-medium text-ink" : "border-transparent text-muted"),
    );
  const icon = bar ? "h-[15px] w-[15px] flex-none" : "hidden";

  return (
    <div className={cn("flex min-w-0 flex-1", bar ? "gap-0.5" : "gap-1")}>
      <button type="button" aria-pressed={view === "look-up"} onClick={() => onShow("look-up")} className={action(view === "look-up")}>
        <IconBook className={icon} />
        Look up
      </button>
      <button type="button" aria-pressed={view === "translate"} onClick={() => onShow("translate")} className={action(view === "translate")}>
        <IconTranslate className={icon} />
        Translate
      </button>
      {tutorAvailable ? (
        <button type="button" onClick={onExplain} className={action(false)}>
          <IconChat className={icon} />
          Explain
        </button>
      ) : null}
    </div>
  );
}
