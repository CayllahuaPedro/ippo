import { TRANSLATE_LANGUAGES } from "@ippo/api/translate-languages";
import { afterEach, expect, it, vi } from "vitest";
import { translateLanguages } from "./translate-languages";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("names every language in English, in order, once", () => {
  const names = translateLanguages.map(({ name }) => name);
  expect(translateLanguages.map(({ code }) => code).toSorted()).toEqual([...TRANSLATE_LANGUAGES].toSorted());
  expect(translateLanguages.filter(({ code, name }) => name === code)).toEqual([]);
  expect(new Set(names).size).toBe(names.length);
  expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b, "en")));
  expect(translateLanguages).toContainEqual({ code: "es", name: "Spanish" });
  expect(translateLanguages).toContainEqual({ code: "zh-CN", name: "Chinese (Simplified)" });
});

it("does not rely on the browser for the names, since Chrome lacks some", async () => {
  vi.stubGlobal("Intl", {
    ...Intl,
    DisplayNames: class {
      of = (code: string) => code;
    },
  });
  vi.resetModules();
  const fresh = await import("./translate-languages");
  expect(fresh.translateLanguages).toContainEqual({ code: "dz", name: "Dzongkha" });
});
