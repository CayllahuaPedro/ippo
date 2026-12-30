import { expect, it } from "vitest";
import { translateLanguages } from "./translate-languages";

it("names every language in English, in order, once", () => {
  const names = translateLanguages.map(({ name }) => name);
  expect(translateLanguages.filter(({ code, name }) => name === code)).toEqual([]);
  expect(new Set(names).size).toBe(names.length);
  expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b, "en")));
  expect(translateLanguages).toContainEqual({ code: "es", name: "Spanish" });
  expect(translateLanguages).toContainEqual({ code: "zh-CN", name: "Chinese (Simplified)" });
});
