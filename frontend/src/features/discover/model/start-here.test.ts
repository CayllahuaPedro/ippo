import { describe, expect, it } from "vitest";
import {
  laterResources,
  levelLabel,
  resourceHost,
  resourceTags,
  startHereSteps,
  thumbnailFit,
} from "./start-here";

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

  it("serves every thumbnail over https with its size", () => {
    for (const { thumbnail } of all) {
      if (!thumbnail) continue;
      expect(new URL(thumbnail.src).protocol).toBe("https:");
      expect(thumbnail.width).toBeGreaterThan(0);
      expect(thumbnail.height).toBeGreaterThan(0);
    }
  });

  it("leaves out a thumbnail only where the site publishes none", () => {
    expect(all.filter((resource) => !resource.thumbnail).map((resource) => resource.id)).toEqual([
      "tadoku-free-books",
      "watanoc-n5",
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

describe("levelLabel", () => {
  it("keeps a level the title does not state", () => {
    expect(levelLabel({ title: "Which one?", japaneseTitle: "どっち？", level: "Level Start" })).toBe("Level Start");
  });

  it("drops a level the title already says", () => {
    expect(levelLabel({ title: "Complete Beginners", level: "Complete beginners" })).toBeNull();
    expect(levelLabel({ title: "N5 articles", japaneseTitle: "和タのＣ", level: "N5" })).toBeNull();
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

describe("thumbnailFit", () => {
  it("fills the frame with a landscape preview", () => {
    expect(thumbnailFit({ width: 1280, height: 720 })).toBe("cover");
    expect(thumbnailFit({ width: 1191, height: 815 })).toBe("cover");
  });

  it("shows a cover or a square poster whole", () => {
    expect(thumbnailFit({ width: 882, height: 1250 })).toBe("contain");
    expect(thumbnailFit({ width: 1200, height: 1200 })).toBe("contain");
  });
});
