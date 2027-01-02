import { test as base, expect } from "@playwright/test";
import { SITE } from "./env";

/** One word is enough to read, look up and mine. The real dictionary is not in the repository. */
const DICTIONARY: Record<string, unknown> = {
  "jmdict.min.json": [
    {
      id: "1467640",
      kanji: ["猫"],
      kana: ["ねこ"],
      forms: ["猫", "ねこ"],
      common: true,
      senses: [{ pos: ["n"], gloss: ["cat"] }],
    },
  ],
  "pitch.json": {},
  "pos-tags.json": { n: "noun" },
  "names.min.json": [],
};

/** A page that reaches nothing but the built site, and fails its test if the page throws: React reports a
 *  failed hydration that way. */
export const test = base.extend<{ guarded: void }>({
  guarded: [
    async ({ context, page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));

      await context.route(
        (url) => url.origin !== SITE,
        (route) => route.abort(),
      );
      await context.route("**/jp/dict/*", (route) => {
        const file = new URL(route.request().url()).pathname.split("/").at(-1)!;
        return route.fulfill({ json: DICTIONARY[file] });
      });

      await use();
      expect(errors, "errors thrown in the page").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
