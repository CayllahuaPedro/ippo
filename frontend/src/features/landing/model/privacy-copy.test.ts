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

  it("says what the tutor receives", () => {
    const tutor = (locale: "en" | "es", title: string) =>
      privacyCopy[locale].sections.find((section) => section.title === title)?.paragraphs?.join(" ") ?? "";

    expect(tutor("en", "The tutor")).toContain("the title of the book");
    expect(tutor("en", "The tutor")).toContain("how many words you know");
    expect(tutor("es", "El tutor")).toContain("el título del libro");
    expect(tutor("es", "El tutor")).toContain("cuántas palabras conoces");
  });

  it("has no empty strings", () => {
    for (const locale of ["en", "es"] as const) {
      const strings = JSON.stringify(privacyCopy[locale]).match(/"([^"\\]|\\.)*"/g) ?? [];
      expect(strings).not.toContain('""');
    }
  });
});
