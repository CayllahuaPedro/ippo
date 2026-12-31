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

  it("says that Google receives the text to translate, and carries Google's disclaimer", () => {
    const translation = (locale: "en" | "es", title: string) =>
      privacyCopy[locale].sections.find((section) => section.title === title)?.paragraphs?.join(" ") ?? "";

    expect(translation("en", "Translation")).toContain("passes it to Google Cloud Translation");
    expect(translation("es", "Traducción")).toContain("lo pasa a Google Cloud Translation");
    for (const text of [translation("en", "Translation"), translation("es", "Traducción")]) {
      expect(text).toContain("THIS SERVICE MAY CONTAIN TRANSLATIONS POWERED BY GOOGLE.");
    }
  });

  it("says that removing a book leaves its saved translations", () => {
    const text = (locale: "en" | "es") => JSON.stringify(privacyCopy[locale]);
    expect(text("en")).toContain("Saved translations stay until you clear this site's data");
    expect(text("es")).toContain("Las traducciones guardadas se quedan hasta que borres los datos de este sitio");
  });

  it("has no empty strings", () => {
    for (const locale of ["en", "es"] as const) {
      const strings = JSON.stringify(privacyCopy[locale]).match(/"([^"\\]|\\.)*"/g) ?? [];
      expect(strings).not.toContain('""');
    }
  });
});
