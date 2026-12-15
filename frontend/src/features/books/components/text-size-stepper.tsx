import { cn } from "@/lib/cn";
import { stepTextSize, TEXT_SIZES, type TextSize, textSizeStep } from "@/features/reader";

type TextSizeStepperProps = {
  value: TextSize;
  onChange: (size: TextSize) => void;
};

export function TextSizeStepper({ value, onChange }: TextSizeStepperProps) {
  const step = textSizeStep(value);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1 rounded-[var(--radius-control)] border border-hairline p-0.5">
        <StepButton
          label="Smaller text"
          disabled={step === 1}
          onClick={() => onChange(stepTextSize(value, -1))}
        >
          A<span className="text-[12px]">−</span>
        </StepButton>
        <span aria-hidden className="flex flex-1 items-center justify-center gap-1.5">
          {TEXT_SIZES.map((size, index) => (
            <span
              key={size}
              className={cn("h-1.5 w-1.5 rounded-full", index < step ? "bg-accent" : "bg-hairline")}
            />
          ))}
        </span>
        <output aria-live="polite" className="w-14 text-center text-[14px] text-muted tabular-nums">
          {`${step} of ${TEXT_SIZES.length}`}
        </output>
        <StepButton
          label="Larger text"
          disabled={step === TEXT_SIZES.length}
          onClick={() => onChange(stepTextSize(value, 1))}
        >
          A<span className="text-[12px]">+</span>
        </StepButton>
      </div>
      <p
        lang="ja"
        data-testid="text-preview"
        style={{ fontSize: `${value}px` }}
        className="m-0 flex min-h-[76px] items-center justify-center overflow-hidden rounded-[var(--radius-control)] bg-wash px-3 font-reader leading-[2.3] whitespace-nowrap"
      >
        <ruby>
          吾輩<rt>わがはい</rt>
        </ruby>
        は
        <ruby>
          猫<rt>ねこ</rt>
        </ruby>
        である
      </p>
    </div>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-9 w-11 flex-none cursor-pointer items-center justify-center rounded-[6px] text-[16px] text-ink transition-colors hover:bg-wash disabled:cursor-default disabled:text-faint disabled:hover:bg-transparent"
    >
      <span aria-hidden className="leading-none">
        {children}
      </span>
    </button>
  );
}
