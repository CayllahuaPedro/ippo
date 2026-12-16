import { describe, expect, it } from "vitest";
import { privacyCopy } from "./privacy-copy";

describe("privacy copy", () => {
  it("es has the same sections, paragraphs and items as en", () => {
    const { en, es } = privacyCopy;
    expect(es.sections).toHaveLength(en.sections.length);
    en.sections.forEach((section, i) => {
      const other = es.sections[i];
      expect(other.paragraphs?.length, section.title).toBe(section.paragraphs?.length);
      expect(other.items?.length, section.title).toBe(section.items?.length);
    });
  });

  it("has no empty strings", () => {
    for (const locale of ["en", "es"] as const) {
      const strings = JSON.stringify(privacyCopy[locale]).match(/"([^"\\]|\\.)*"/g) ?? [];
      expect(strings).not.toContain('""');
    }
  });
});
