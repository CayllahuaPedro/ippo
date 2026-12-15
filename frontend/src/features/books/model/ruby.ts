import type { Segment } from "@/features/reader";

const KANJI = /[㐀-鿿豈-﫿々〆ヶ]/;
const KATAKANA = /[ァ-ヶ]/g;

const toHiragana = (text: string) =>
  text.replace(KATAKANA, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60));

function sharedEdge(a: string, b: string, fromEnd: boolean): number {
  let length = 0;
  while (length < a.length && length < b.length) {
    const i = fromEnd ? a.length - 1 - length : length;
    const j = fromEnd ? b.length - 1 - length : length;
    if (KANJI.test(a[i]) || toHiragana(a[i]) !== b[j]) break;
    length++;
  }
  return length;
}

export function rubySegments(surface: string, reading: string | null | undefined): Segment[] {
  if (!reading || !KANJI.test(surface)) return [{ base: surface }];

  const prefix = sharedEdge(surface, reading, false);
  const suffix = sharedEdge(surface.slice(prefix), reading.slice(prefix), true);
  const core = surface.slice(prefix, surface.length - suffix);
  const coreReading = reading.slice(prefix, reading.length - suffix);
  if (!core || !coreReading || /[぀-ゟ゠-ヿ]/.test(core)) {
    return [{ base: surface, reading }];
  }

  return [
    ...(prefix > 0 ? [{ base: surface.slice(0, prefix) }] : []),
    { base: core, reading: coreReading },
    ...(suffix > 0 ? [{ base: surface.slice(surface.length - suffix) }] : []),
  ];
}
