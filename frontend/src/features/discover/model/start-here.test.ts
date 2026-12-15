import { describe, expect, it } from "vitest";
import { laterResources, resourceHost, resourceTags, startHereSteps } from "./start-here";

const all = [...startHereSteps, ...laterResources];

describe("start here resources", () => {
  it("links every resource over https", () => {
    for (const resource of all) {
      expect(new URL(resource.url).protocol).toBe("https:");
    }
  });

  it("uses only the four known kinds", () => {
    for (const resource of all) {
      expect(["video", "book", "audio", "article"]).toContain(resource.kind);
    }
  });

  it("has unique ids", () => {
    expect(new Set(all.map((resource) => resource.id)).size).toBe(all.length);
  });

  it("orders the steps from first video to the podcast", () => {
    expect(startHereSteps.map((resource) => resource.url)).toEqual([
      "https://www.youtube.com/playlist?list=PLPdNX2arS9Mb1iiA0xHkxj3KVwssHQxYP",
      "https://www.youtube.com/playlist?list=PLt4c6vHCiki0kC-X_PHF_6WYOEd1qhSZS",
      "https://tadoku.org/japanese/book/8137/",
      "https://tadoku.org/japanese/book/8519/",
      "https://www3.nhk.or.jp/nhkworld/lesson/en/",
      "https://nihongoconteppei.com/",
    ]);
  });

  it("keeps six resources for later", () => {
    expect(laterResources.map((resource) => resource.url)).toEqual([
      "https://tadoku.org/japanese/en/free-books-en/",
      "https://tadoku.org/japanese/book/4156/",
      "https://tadoku.org/japanese/book/4907/",
      "https://www.erin.jpf.go.jp/en/lesson/01/",
      "https://watanoc.com/tag/n5",
      "https://yomujp.com/n5l/",
    ]);
  });

  it("states no percentages anywhere", () => {
    expect(JSON.stringify(all)).not.toContain("%");
  });
});

describe("resourceTags", () => {
  it("names downloads and status", () => {
    expect(
      resourceTags({ downloadable: "PDF + audio", status: "archived" }),
    ).toEqual(["PDF + audio", "Archived"]);
  });

  it("capitalises a partly paid status", () => {
    expect(resourceTags({ status: "partly paid" })).toEqual(["Partly paid"]);
  });

  it("returns nothing for a plain resource", () => {
    expect(resourceTags({})).toEqual([]);
  });
});

describe("resourceHost", () => {
  it("drops the www prefix", () => {
    expect(resourceHost("https://www.youtube.com/playlist?list=x")).toBe("youtube.com");
  });

  it("drops a numbered www prefix", () => {
    expect(resourceHost("https://www3.nhk.or.jp/nhkworld/lesson/en/")).toBe("nhk.or.jp");
  });

  it("keeps other subdomains", () => {
    expect(resourceHost("https://www.erin.jpf.go.jp/en/lesson/01/")).toBe("erin.jpf.go.jp");
  });
});
