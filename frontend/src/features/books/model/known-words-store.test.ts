import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import { type KnownWords, openKnownWords } from "./known-words-store";

describe("known words store", () => {
  let factory: IDBFactory;
  let known: KnownWords;

  beforeEach(async () => {
    factory = new IDBFactory();
    known = await openKnownWords({ factory });
  });

  it("starts empty", async () => {
    expect(await known.list()).toEqual(new Set());
  });

  it("remembers words marked as known", async () => {
    await known.add("jmdict:1");
    await known.add("jmdict:2");
    expect(await known.list()).toEqual(new Set(["jmdict:1", "jmdict:2"]));
  });

  it("keeps a word once however often it is marked", async () => {
    await known.add("jmdict:1");
    await known.add("jmdict:1");
    expect(await known.list()).toEqual(new Set(["jmdict:1"]));
  });

  it("forgets a word marked as unknown again", async () => {
    await known.add("jmdict:1");
    await known.remove("jmdict:1");
    expect(await known.list()).toEqual(new Set());
  });

  it("keeps the words across a reopen", async () => {
    await known.add("jmdict:1");
    const reopened = await openKnownWords({ factory });
    expect(await reopened.list()).toEqual(new Set(["jmdict:1"]));
  });
});
