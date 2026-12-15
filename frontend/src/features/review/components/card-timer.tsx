import { useElapsedSeconds } from "../hooks/use-elapsed-seconds";
import { formatElapsed } from "../model/elapsed";

export function CardTimer() {
  const seconds = useElapsedSeconds();
  return (
    <span role="timer" aria-label="Time on this card" className="text-[14px] text-faint tabular-nums">
      {formatElapsed(seconds)}
    </span>
  );
}
