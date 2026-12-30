import { type Ref, useEffect, useRef } from "react";
import { IconClose } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { POPUP_WIDTH } from "@/features/reader";
import { cn } from "@/lib/cn";
import { SelectionTabs } from "./selection-tabs";

type SelectionPanelProps = {
  text: string;
  view: "bar" | "look-up" | "translate" | "too-long";
  desktop: boolean;
  /** Offset within the reading pane, on a desktop. */
  position: { left: number; top: number };
  onShow: (view: "look-up" | "translate") => void;
  onExplain: () => void;
  onClose: () => void;
  panelRef?: Ref<HTMLDivElement>;
  children: React.ReactNode;
};

const LABEL = "Selected text";

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Close"
      className="flex h-9 w-9 flex-none cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-muted transition-colors hover:bg-wash hover:text-ink pointer-coarse:h-11 pointer-coarse:w-11"
    >
      <IconClose className="h-[18px] w-[18px]" />
    </button>
  );
}

function TooLong() {
  return (
    <div role="status" className="flex flex-col gap-1 py-3.5 pl-4">
      <p className="m-0 text-[15px]">Select less text.</p>
      <p className="m-0 text-[14px] text-muted">Stay within one paragraph, up to 300 characters.</p>
    </div>
  );
}

export function SelectionPanel(props: SelectionPanelProps) {
  return props.desktop ? <FloatingPanel {...props} /> : <PhonePanel {...props} />;
}

function FloatingPanel({ text, view, position, onShow, onExplain, onClose, panelRef, children }: SelectionPanelProps) {
  const content = useRef<HTMLDivElement>(null);
  const open = view === "look-up" || view === "translate";

  useEffect(() => {
    if (open) content.current?.focus({ preventScroll: true });
  }, [open, text]);

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={LABEL}
      style={{ left: position.left, top: position.top, ...(open && { width: POPUP_WIDTH }) }}
      className="absolute z-20 rounded-[var(--radius-panel)] border border-hairline bg-ground text-ink shadow-float"
    >
      {view === "too-long" ? (
        <div className="flex items-start gap-2 pr-2">
          <TooLong />
          <span className="pt-2">
            <CloseButton onClose={onClose} />
          </span>
        </div>
      ) : (
        <div className={cn("flex items-center", open ? "border-b border-hairline pr-1.5 pl-3.5" : "p-1")}>
          <SelectionTabs view={view} desktop onShow={onShow} onExplain={onExplain} />
          {open ? <CloseButton onClose={onClose} /> : null}
        </div>
      )}
      {open ? (
        <div ref={content} tabIndex={-1} className="flex flex-col gap-4 p-5 focus:outline-none">
          {children}
        </div>
      ) : null}
    </div>
  );
}

function PhonePanel({ text, view, onShow, onExplain, onClose, children }: SelectionPanelProps) {
  const open = view === "look-up" || view === "translate";
  const heading = (
    <div className="flex items-center gap-2 pl-4 pr-2">
      <p lang="ja" className="m-0 min-w-0 flex-1 truncate font-jp text-[16px]">
        {text}
      </p>
      <CloseButton onClose={onClose} />
    </div>
  );

  return (
    <>
      {open ? null : (
        <div
          role="dialog"
          aria-label={LABEL}
          className="fixed inset-x-2 bottom-[calc(var(--tabbar-h)+0.5rem)] z-30 rounded-[var(--radius-panel)] border border-hairline bg-ground pt-1 text-ink shadow-float"
        >
          {view === "too-long" ? (
            <div className="flex items-start justify-between pr-2">
              <TooLong />
              <CloseButton onClose={onClose} />
            </div>
          ) : (
            <>
              {heading}
              <div className="flex px-2 pb-1">
                <SelectionTabs view={view} desktop={false} onShow={onShow} onExplain={onExplain} />
              </div>
            </>
          )}
        </div>
      )}
      <Sheet open={open} onClose={onClose} label={LABEL} height="auto">
        {open ? (
          <div className="flex max-h-[78svh] min-h-0 flex-col">
            {heading}
            <div className="flex flex-none border-b border-hairline px-2">
              <SelectionTabs view={view} desktop={false} onShow={onShow} onExplain={onExplain} />
            </div>
            <div className="flex flex-col gap-4 overflow-y-auto px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {children}
            </div>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}
