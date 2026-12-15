import { toMora } from "ippo-extension/core/mora";
import { classifyPitch, type PitchPattern } from "ippo-extension/core/pitch";

export type MoraPitch = { mora: string; high: boolean; drop: boolean };

const PATTERN_NAMES: Record<Exclude<PitchPattern, "unknown">, string> = {
  heiban: "Heiban",
  atamadaka: "Atamadaka",
  nakadaka: "Nakadaka",
  odaka: "Odaka",
};

/** Standard notation: the pattern and the mora after which the pitch drops, e.g. "Nakadaka [2]". */
export function pitchName(kana: string, accent: number): string | null {
  const pattern = classifyPitch(kana, accent);
  return pattern === "unknown" ? null : `${PATTERN_NAMES[pattern]} [${accent}]`;
}

export function pitchContour(kana: string, accent: number): MoraPitch[] {
  const moras = toMora(kana);
  return moras.map((mora, index) => {
    const position = index + 1;
    if (accent === 0) return { mora, high: position > 1 || moras.length === 1, drop: false };
    const high = accent === 1 ? position === 1 : position > 1 && position <= accent;
    return { mora, high, drop: position === accent };
  });
}
