import { beforeEach, describe, expect, it, vi } from "vitest";
import { LEGACY_SETTINGS_KEY } from "@/lib/theme";
import {
  defaultSettings,
  parseSettings,
  readSettings,
  STORAGE_KEY,
  writeSettings,
} from "./settings-storage";

describe("parseSettings", () => {
  it("explains in Spanish when the stored settings predate the choice", () => {
    expect(parseSettings('{"furigana":"off"}').explainIn).toBe("es");
  });

  it("explains in Spanish when the stored language is not one it knows", () => {
    expect(parseSettings('{"explainIn":"fr"}').explainIn).toBe("es");
  });

  it("translates to the language of explanations until another is chosen", () => {
    expect(parseSettings('{"explainIn":"en"}').translateTo).toBeNull();
    expect(parseSettings('{"translateTo":"fr"}').translateTo).toBe("fr");
    expect(parseSettings('{"translateTo":"klingon"}').translateTo).toBeNull();
    expect(parseSettings('{"translateTo":"ja"}').translateTo).toBeNull();
  });

  it("falls back when nothing is stored", () => {
    expect(parseSettings(null)).toEqual(defaultSettings);
  });

  it("falls back on text that is not json", () => {
    expect(parseSettings("{not json")).toEqual(defaultSettings);
  });

  it("falls back on json that is not an object", () => {
    expect(parseSettings('"dark"')).toEqual(defaultSettings);
  });

  it("reads a complete set of settings", () => {
    const stored = { furigana: "off", mode: "dense", textSize: 26, font: "mincho", explainIn: "en", translateTo: "pt" };

    expect(parseSettings(JSON.stringify(stored))).toEqual(stored);
  });

  it("defaults to the designed size and the gothic face", () => {
    expect(defaultSettings).toMatchObject({ textSize: 23, font: "gothic" });
  });

  it("upgrades settings saved before size and font existed", () => {
    const raw = JSON.stringify({ furigana: "off", mode: "book" });

    expect(parseSettings(raw)).toEqual({ furigana: "off", mode: "book", textSize: 23, font: "gothic", explainIn: "es", translateTo: null });
  });

  it("rejects a size that is not one of the steps", () => {
    expect(parseSettings(JSON.stringify({ textSize: 21 })).textSize).toBe(23);
    expect(parseSettings(JSON.stringify({ textSize: "26" })).textSize).toBe(23);
  });

  it("rejects an unknown font", () => {
    expect(parseSettings(JSON.stringify({ font: "comic" })).font).toBe("gothic");
  });

  it("keeps the values it recognises and defaults the rest", () => {
    const raw = JSON.stringify({ furigana: "always" });

    expect(parseSettings(raw)).toEqual({ ...defaultSettings, furigana: "always" });
  });

  it("drops the theme, which is no longer a reader setting", () => {
    const raw = JSON.stringify({ theme: "dark", pairing: "sumi", mode: "book" });

    expect(parseSettings(raw)).toEqual({ ...defaultSettings, mode: "book" });
  });

  it("rejects a value outside the allowed set", () => {
    const raw = JSON.stringify({ furigana: "neon", mode: "dense" });

    expect(parseSettings(raw).furigana).toBe(defaultSettings.furigana);
  });

  it("rejects a value of the wrong type", () => {
    expect(parseSettings(JSON.stringify({ mode: 7 })).mode).toBe(
      defaultSettings.mode,
    );
  });
});

describe("readSettings / writeSettings", () => {
  beforeEach(() => window.localStorage.clear());

  it("round-trips through storage", () => {
    const values = { furigana: "always", mode: "book", textSize: 18, font: "textbook", explainIn: "en", translateTo: "pt" } as const;
    writeSettings(values);

    expect(readSettings()).toEqual(values);
  });

  it("writes under the documented key", () => {
    writeSettings(defaultSettings);

    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it("is the key the theme migrates its legacy choice from", () => {
    expect(STORAGE_KEY).toBe(LEGACY_SETTINGS_KEY);
  });

  it("returns defaults when storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(readSettings()).toEqual(defaultSettings);
  });

  it("does not throw when storage refuses to save", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });

    expect(() => writeSettings(defaultSettings)).not.toThrow();
  });
});
