import { IconChat } from "@/components/ui/icons";
import { tutorAvailable } from "@/features/tutor";

export function ExplainButton({ onExplain }: { onExplain: () => void }) {
  if (!tutorAvailable) return null;

  return (
    <button
      type="button"
      onClick={onExplain}
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-control)] border border-accent bg-ground px-5 py-2.5 text-[15px] whitespace-nowrap text-accent transition-colors hover:bg-tint"
    >
      <IconChat className="h-[18px] w-[18px] flex-none" />
      Explain this sentence
    </button>
  );
}
