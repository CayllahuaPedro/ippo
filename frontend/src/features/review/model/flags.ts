import type { Flag } from "../types";

type FlagInfo = { flag: Exclude<Flag, 0>; name: string; color: string };

const NAMES = ["Red", "Orange", "Green", "Blue", "Pink", "Turquoise", "Purple"] as const;

export const FLAGS: readonly FlagInfo[] = NAMES.map((name, i) => ({
  flag: (i + 1) as FlagInfo["flag"],
  name,
  color: `var(--flag-${i + 1})`,
}));

export const flagOf = (flag: Flag): FlagInfo | null => FLAGS.find((f) => f.flag === flag) ?? null;
