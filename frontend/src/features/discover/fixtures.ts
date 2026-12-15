import type { Recommendation } from "./types";

/* Stand-in shelves, shaped like the /mining selection re-ranked by expected
   comprehension. */

export const comfortable: Recommendation[] = [
  {
    id: "rec-v1",
    kind: "video",
    extent: "4 min",
    japaneseTitle: "雪の朝、電車が止まった",
    source: "NHK Easy News · subtitled",
    forecast: { expected: 93, low: 88, high: 96 },
    note: "11 new words\n2 already in your SRS",
    imageDescription: "NHK news still: snowy morning platform",
  },
  {
    id: "rec-a1",
    kind: "article",
    extent: "800 chars",
    japaneseTitle: "猫と暮らす、静かな一日",
    source: "Curated blog · plain style",
    forecast: { expected: 95, low: 91, high: 98 },
    note: "6 new words\nno kanji above N4",
    imageDescription: "Photo: cat on a windowsill",
  },
  {
    id: "rec-b1",
    kind: "book",
    extent: "Vol. 1",
    japaneseTitle: "となりの町の四つ葉",
    source: "Manga · furigana throughout",
    forecast: { expected: 91, low: 85, high: 95 },
    note: "heavy spoken forms\n1,100 words per volume",
    imageDescription: "Book cover: slice-of-life manga",
  },
];
