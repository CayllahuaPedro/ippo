import { IconBook, IconClose, IconTranslate } from "@/components/ui/icons";
import { RubyText } from "./ruby-text";

type ChosenTextProps = {
  text: string;
  /** Null once a question has been asked about it. */
  onRemove: (() => void) | null;
  /** Null when the text is no longer selected in the book. */
  onShow: ((view: "look-up" | "translate") => void) | null;
};

const action =
  "flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] px-2 text-[14px] text-muted transition-colors hover:bg-wash hover:text-ink pointer-coarse:h-11";

export function ChosenText({ text, onRemove, onShow }: ChosenTextProps) {
  return (
    <div className="flex flex-none flex-col gap-1 border-b border-hairline pb-2">
      <div className="flex items-start gap-2">
        <p lang="ja" className="m-0 max-h-[5.5em] min-w-0 flex-1 overflow-y-auto font-jp text-[17px] leading-[1.8] text-ink">
          <RubyText text={text} />
        </p>
        {onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove this text"
            className="flex h-8 w-8 flex-none cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-muted transition-colors hover:bg-wash hover:text-ink pointer-coarse:h-11 pointer-coarse:w-11"
          >
            <IconClose className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      {onShow ? (
        <div className="-mx-2 flex gap-1">
          <button type="button" onClick={() => onShow("look-up")} className={action}>
            <IconBook className="h-[15px] w-[15px]" />
            Look up
          </button>
          <button type="button" onClick={() => onShow("translate")} className={action}>
            <IconTranslate className="h-[15px] w-[15px]" />
            Translate
          </button>
        </div>
      ) : null}
    </div>
  );
}
