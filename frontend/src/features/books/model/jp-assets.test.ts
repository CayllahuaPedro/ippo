import { describe, expect, it } from "vitest";
import { jpAssetUrl } from "./jp-assets";

describe("jpAssetUrl", () => {
  it("serves the assets from the app itself by default", () => {
    expect(jpAssetUrl("/dict/pitch.json")).toBe("/jp/dict/pitch.json");
  });

  it("serves them from another host when one is configured", () => {
    expect(jpAssetUrl("/dict/pitch.json", "https://assets.example.com/jp")).toBe(
      "https://assets.example.com/jp/dict/pitch.json",
    );
  });

  it("tolerates a trailing slash on the configured base", () => {
    expect(jpAssetUrl("/dict/pitch.json", "https://assets.example.com/jp/")).toBe(
      "https://assets.example.com/jp/dict/pitch.json",
    );
  });
});
