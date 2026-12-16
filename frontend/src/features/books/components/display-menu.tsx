import { useCallback, useId, useRef, useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import { useDismiss } from "@/hooks/use-dismiss";
import { cn } from "@/lib/cn";
import type { ExplainLanguage } from "@/lib/types";
import type { FuriganaMode, ReaderFont, ReaderMode, TextSize } from "@/features/reader";
import { FontPicker } from "./font-picker";
import { TextSizeStepper } from "./text-size-stepper";

type DisplayMenuProps = {
  mode: ReaderMode;
  furigana: FuriganaMode;
  textSize: TextSize;
  font: ReaderFont;
  explainIn: ExplainLanguage;
  onMode: (mode: ReaderMode) => void;
  onFurigana: (furigana: FuriganaMode) => void;
  onTextSize: (size: TextSize) => void;
  onFont: (font: ReaderFont) => void;
  onExplainIn: (language: ExplainLanguage) => void;
};

const modeOptions: { value: ReaderMode; label: string }[] = [
  { value: "learn", label: "Learn" },
  { value: "book", label: "Book" },
  { value: "dense", label: "Dense" },
];

const furiganaOptions: { value: FuriganaMode; label: string }[] = [
  { value: "hover", label: "On hover" },
  { value: "always", label: "Always" },
  { value: "off", label: "Off" },
];

const explainOptions: { value: ExplainLanguage; label: string }[] = [
  { value: "es", label: "Español" },
  { value: "en", label: "English" },
];

export function DisplayMenu({
  mode,
  furigana,
  textSize,
  font,
  explainIn,
  onMode,
  onFurigana,
  onTextSize,
  onFont,
  onExplainIn,
}: DisplayMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  return (
    <div ref={ref} className="relative flex-none">
      <button
        type="button"
        aria-label="Display options"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(!open)}
        className={cn(
          "flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-[var(--radius-control)] px-2 text-[16px] text-muted transition-colors hover:bg-wash hover:text-ink",
          open && "bg-wash text-ink",
        )}
      >
        <span aria-hidden className="leading-none">
          A<span className="text-[12px]">a</span>
        </span>
      </button>

      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label="Display options"
          className="absolute top-full right-0 z-30 mt-2 flex max-h-[calc(100dvh-var(--header-h)-var(--tabbar-h)-4.5rem)] w-[min(22rem,calc(100vw-2rem))] flex-col gap-5 overflow-y-auto overscroll-contain rounded-[var(--radius-panel)] border border-hairline bg-ground p-5 shadow-float"
        >
          <Field label="Text size" hint="Japanese text">
            <TextSizeStepper value={textSize} onChange={onTextSize} />
          </Field>
          <Field label="Font" hint="Japanese face">
            <FontPicker value={font} onChange={onFont} />
          </Field>
          <Field label="Layout" hint="How the text is set">
            <Segmented label="Layout" size="sm" value={mode} options={modeOptions} onChange={onMode} />
          </Field>
          <Field label="Furigana" hint="Readings above the kanji">
            <Segmented
              label="Furigana"
              size="sm"
              value={furigana}
              options={furiganaOptions}
              onChange={onFurigana}
            />
          </Field>
          <Field label="Explanations" hint="Tutor language">
            <Segmented
              label="Explanations"
              size="sm"
              value={explainIn}
              options={explainOptions}
              onChange={onExplainIn}
            />
          </Field>
        </div>
      ) : null}
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-[15px] font-medium">
        {label}
        <span className="ml-2 font-normal text-muted">{hint}</span>
      </p>
      {children}
    </div>
  );
}
