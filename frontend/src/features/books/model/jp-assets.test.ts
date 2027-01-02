import { afterEach, describe, expect, it, vi } from "vitest";
import { jpAssetUrl } from "./jp-assets";

afterEach(() => vi.unstubAllEnvs());

describe("jpAssetUrl", () => {
  it("serves the assets from the app itself by default", () => {
    expect(jpAssetUrl("/dict/pitch.json")).toBe("/jp/dict/pitch.json");
  });

  it("serves them from the app when the variable is left empty, as in .env.example", () => {
    vi.stubEnv("NEXT_PUBLIC_JP_ASSETS_URL", "");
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
