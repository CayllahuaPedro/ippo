import { IDBFactory } from "fake-indexeddb";
import { expect, it } from "vitest";
import { openTranslations } from "./translation-store";

it("keeps a translation for its own text and language, between visits", async () => {
  const factory = new IDBFactory();
  const store = await openTranslations({ factory });
  await store.put("雨", "es", "la lluvia");

  const later = await openTranslations({ factory });
  expect(await later.get("雨", "es")).toBe("la lluvia");
  expect(await later.get("雨", "en")).toBeNull();
  expect(await later.get("傘", "es")).toBeNull();
});
