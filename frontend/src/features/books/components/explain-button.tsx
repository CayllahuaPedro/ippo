import { IconChat } from "@/components/ui/icons";
import { tutorAvailable } from "@/features/tutor";
import { secondaryAction, secondaryActionIcon } from "./secondary-action";

export function ExplainButton({ onExplain }: { onExplain: () => void }) {
  if (!tutorAvailable) return null;

  return (
    <button
      type="button"
      onClick={onExplain}
      className={secondaryAction}
    >
      <IconChat className={secondaryActionIcon} />
      Explain this sentence
    </button>
  );
}
