import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { privacyCopy } from "../model/privacy-copy";
import { PrivacyPage } from "./privacy-page";

describe("PrivacyPage", () => {
  it("renders the localized title and every section", () => {
    render(<PrivacyPage locale="es" />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(privacyCopy.es.title);
    for (const section of privacyCopy.es.sections) {
      expect(screen.getByRole("heading", { level: 2, name: section.title })).toBeTruthy();
    }
  });

  it("keeps the language switcher on the privacy page", () => {
    render(<PrivacyPage locale="es" />);
    for (const link of screen.getAllByRole("link", { name: "EN" })) {
      expect(link.getAttribute("href")).toBe("/privacy");
    }
    for (const link of screen.getAllByRole("link", { name: "ES" })) {
      expect(link.getAttribute("href")).toBe("/es/privacy");
    }
  });

  it("links back to the localized landing", () => {
    render(<PrivacyPage locale="es" />);
    expect(screen.getByRole("link", { name: privacyCopy.es.back }).getAttribute("href")).toBe("/es");
  });

  it("says that books and dictionaries stay on the device", () => {
    const text = JSON.stringify(privacyCopy.en);
    expect(text).toMatch(/EPUB/);
    expect(text).toMatch(/dictionaries/);
    expect(text).toMatch(/never leave your browser/);
  });
});
