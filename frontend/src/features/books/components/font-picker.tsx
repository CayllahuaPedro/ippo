import { cn } from "@/lib/cn";
import type { ReaderFont } from "@/features/reader";
import { readerFontStack } from "../model/reader-fonts";

const fontOptions: { value: ReaderFont; label: string; face: string }[] = [
  { value: "gothic", label: "Gothic", face: "Zen Kaku Gothic" },
  { value: "mincho", label: "Mincho", face: "Shippori Mincho" },
  { value: "rounded", label: "Rounded", face: "Zen Maru Gothic" },
  { value: "textbook", label: "Textbook", face: "Klee One" },
];

type FontPickerProps = {
  value: ReaderFont;
  onChange: (font: ReaderFont) => void;
};

export function FontPicker({ value, onChange }: FontPickerProps) {
  return (
    <div role="radiogroup" aria-label="Japanese font" className="grid grid-cols-2 gap-2">
      {fontOptions.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.label}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex min-w-0 cursor-pointer flex-col items-start gap-0.5 rounded-[var(--radius-control)] border px-3 py-2.5 text-left transition-colors",
              selected
                ? "border-accent bg-tint shadow-[inset_0_0_0_1px_var(--color-accent)]"
                : "border-hairline hover:bg-wash",
            )}
          >
            <span
              aria-hidden
              lang="ja"
              style={{ fontFamily: readerFontStack[option.value] }}
              className="text-[22px] leading-[1.4]"
            >
              本を読む
            </span>
            <span className={cn("text-[15px] text-ink", selected && "font-medium")}>
              {option.label}
            </span>
            <span className="max-w-full truncate text-[14px] text-muted">{option.face}</span>
          </button>
        );
      })}
    </div>
  );
}
