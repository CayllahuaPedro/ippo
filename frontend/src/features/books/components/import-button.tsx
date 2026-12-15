import { useId } from "react";
import { cn } from "@/lib/cn";
import { ACCEPTED_FILES } from "../model/import-book";

type ImportButtonProps = {
  onImport: (files: File[]) => void;
  disabled?: boolean;
  label?: string;
  variant?: "primary" | "outline";
};

export function ImportButton({ onImport, disabled = false, label = "Import book", variant = "primary" }: ImportButtonProps) {
  const id = useId();

  return (
    <label
      htmlFor={id}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center rounded-[var(--radius-control)] border px-[18px] py-2.5 text-[15px] whitespace-nowrap transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
        variant === "primary"
          ? "border-accent bg-accent text-on-accent hover:bg-accent-hover"
          : "border-accent bg-ground text-accent hover:bg-tint",
        disabled && "pointer-events-none border-hairline bg-wash text-muted",
      )}
    >
      {label}
      <input
        id={id}
        type="file"
        accept={ACCEPTED_FILES}
        multiple
        disabled={disabled}
        aria-label="Import book"
        className="sr-only"
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (files.length > 0) onImport(files);
        }}
      />
    </label>
  );
}
