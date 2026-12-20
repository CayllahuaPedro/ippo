import { flagOf } from "../model/flags";
import type { Flag } from "../types";

export function FlagMarker({ flag }: { flag: Flag }) {
  const info = flagOf(flag);
  if (!info) return null;
  return (
    <span className="flex items-center">
      <span aria-hidden className="size-3 rounded-full" style={{ backgroundColor: info.color }} />
      <span className="sr-only">{info.name} flag</span>
    </span>
  );
}
