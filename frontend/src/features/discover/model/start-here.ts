import type { StartHereResource } from "../types";

/* Checked by hand on 2026-12-15. Listed in the order a beginner should try them. */

export const startHereSteps: StartHereResource[] = [
  {
    id: "natural-japanese-complete-beginner",
    kind: "video",
    title: "Complete Beginner Japanese",
    japaneseTitle: "日本語超初心者",
    url: "https://www.youtube.com/playlist?list=PLPdNX2arS9Mb1iiA0xHkxj3KVwssHQxYP",
    creator: "Natural Japanese (formerly Comprehensible Japanese)",
    level: "Complete beginner",
    note: "Thirteen videos of comprehensible input that start from zero, in slow, simple Japanese.",
  },
  {
    id: "asami-complete-beginners",
    kind: "video",
    title: "Complete Beginners",
    url: "https://www.youtube.com/playlist?list=PLt4c6vHCiki0kC-X_PHF_6WYOEd1qhSZS",
    creator: "Japanese Immersion with Asami",
    level: "Complete beginners",
    note: "Twenty picture stories told entirely in Japanese, so you follow along from the drawings.",
  },
  {
    id: "tadoku-docchi",
    kind: "book",
    title: "Which one?",
    japaneseTitle: "どっち？",
    url: "https://tadoku.org/japanese/book/8137/",
    creator: "NPO Tadoku Supporters",
    level: "Level Start, designed for absolute beginners",
    note: "A first picture book to read on your own, with a recording to listen along. Free under CC BY-NC-ND 4.0.",
    downloadable: "PDF + audio",
  },
  {
    id: "tadoku-kore-naani",
    kind: "book",
    title: "What is this?",
    japaneseTitle: "これ、なあに？",
    url: "https://tadoku.org/japanese/book/8519/",
    creator: "NPO Tadoku Supporters",
    level: "Level 0",
    note: "A photo book with furigana over every kanji, plus a recording of the whole text.",
    downloadable: "PDF + audio",
  },
  {
    id: "nhk-easy-japanese",
    kind: "audio",
    title: "Easy Japanese",
    url: "https://www3.nhk.or.jp/nhkworld/lesson/en/",
    creator: "NHK WORLD-JAPAN",
    level: "Beginner",
    note: "Forty-eight short conversation lessons. The audio and a textbook are free to download for personal use.",
    downloadable: "PDF + audio",
  },
  {
    id: "nihongo-con-teppei",
    kind: "audio",
    title: "Nihongo con Teppei for beginners",
    url: "https://nihongoconteppei.com/",
    creator: "Teppei",
    level: "Japanese podcast for beginners",
    note: "Short episodes at natural speed. Not for day one: come back after a few weeks of the steps above.",
  },
];

export const laterResources: StartHereResource[] = [
  {
    id: "tadoku-free-books",
    kind: "book",
    title: "Free graded readers",
    url: "https://tadoku.org/japanese/en/free-books-en/",
    creator: "NPO Tadoku Supporters",
    level: "Level Start to Level 5",
    note: "The full free library: about 19 Level Start books and 37 at Level 0, then upward.",
    downloadable: "PDF",
  },
  {
    id: "tadoku-taihen",
    kind: "book",
    title: "Oh no!",
    japaneseTitle: "たいへん！！",
    url: "https://tadoku.org/japanese/book/4156/",
    creator: "NPO Tadoku Supporters",
    level: "Level Start",
    note: "Another very short picture story for your first weeks.",
    downloadable: "PDF",
  },
  {
    id: "tadoku-tamago",
    kind: "book",
    title: "Eggs",
    japaneseTitle: "たまご",
    url: "https://tadoku.org/japanese/book/4907/",
    creator: "NPO Tadoku Supporters",
    level: "Level 0",
    note: "A short book once Level Start feels easy.",
    downloadable: "PDF",
  },
  {
    id: "erin-lesson-1",
    kind: "video",
    title: "Erin's Challenge! I Can Speak Japanese, lesson 1",
    url: "https://www.erin.jpf.go.jp/en/lesson/01/",
    creator: "The Japan Foundation",
    level: "Beginner",
    note: "A drama-style course in 25 lessons that follows a student through life at a Japanese school.",
  },
  {
    id: "watanoc-n5",
    kind: "article",
    title: "N5 articles",
    japaneseTitle: "和タのＣ",
    url: "https://watanoc.com/tag/n5",
    creator: "Watanoc",
    level: "N5",
    note: "Short, easy articles. Nothing new has been posted since 2016.",
    status: "archived",
  },
  {
    id: "yomujp-n6",
    kind: "article",
    title: "N6 articles",
    japaneseTitle: "日本語多読道場",
    url: "https://yomujp.com/n5l/",
    creator: "Yomujp",
    level: "N6",
    note: "Graded articles. New ones are free for four weeks, then go behind a subscription.",
    status: "partly paid",
  },
];

const statusLabels: Record<NonNullable<StartHereResource["status"]>, string> = {
  archived: "Archived",
  "partly paid": "Partly paid",
};

export function resourceTags({
  downloadable,
  status,
}: Pick<StartHereResource, "downloadable" | "status">): string[] {
  const tags: string[] = [];
  if (downloadable) tags.push(downloadable);
  if (status) tags.push(statusLabels[status]);
  return tags;
}

export function resourceHost(url: string): string {
  return new URL(url).hostname.replace(/^www\d*\./, "");
}
