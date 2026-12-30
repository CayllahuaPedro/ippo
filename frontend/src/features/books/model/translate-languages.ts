import { TRANSLATE_LANGUAGES } from "@ippo/api/translate-languages";

/** Names browsers do not have, or that say less than Google's own. */
const NAMES: Record<string, string> = {
  alz: "Alur",
  bts: "Batak Simalungun",
  btx: "Batak Karo",
  cnh: "Hakha Chin",
  dov: "Dombe",
  hrx: "Hunsrik",
  ktu: "Kituba",
  yua: "Yucatec Maya",
  "zh-CN": "Chinese (Simplified)",
  "zh-TW": "Chinese (Traditional)",
};

const names = new Intl.DisplayNames("en", { type: "language", languageDisplay: "standard" });

export const translateLanguages = TRANSLATE_LANGUAGES.map((code) => ({
  code: code as string,
  name: NAMES[code] ?? names.of(code) ?? code,
})).sort((a, b) => a.name.localeCompare(b.name, "en"));
