import type { Metadata } from "next";
import { afterEach, describe, expect, it, vi } from "vitest";

import { copy } from "./copy";
import { landingMetadata, privacyMetadata } from "./metadata";

describe("landingMetadata", () => {
  it("points es alternates at /es with x-default on /", () => {
    expect(landingMetadata("es").alternates).toEqual({
      canonical: "/es",
      languages: { en: "/", es: "/es", "x-default": "/" },
    });
  });

  it("canonicalises en to /", () => {
    expect(landingMetadata("en").alternates?.canonical).toBe("/");
  });

  it("takes title and description from the locale copy", () => {
    for (const locale of ["en", "es"] as const) {
      const meta = landingMetadata(locale);
      expect(meta.title).toBe(copy[locale].meta.title);
      expect(meta.description).toBe(copy[locale].meta.description);
    }
  });

  it("sets the open graph locale", () => {
    expect(landingMetadata("en").openGraph?.locale).toBe("en_US");
    expect(landingMetadata("es").openGraph?.locale).toBe("es_ES");
  });
});

describe("privacyMetadata", () => {
  it("canonicalises each locale and points alternates at both privacy pages", () => {
    expect(privacyMetadata("es").alternates).toEqual({
      canonical: "/es/privacy",
      languages: { en: "/privacy", es: "/es/privacy", "x-default": "/privacy" },
    });
    expect(privacyMetadata("en").alternates.canonical).toBe("/privacy");
  });
});

describe("share image", () => {
  it("gives every public page an image in its own locale", () => {
    for (const locale of ["en", "es"] as const) {
      for (const meta of [landingMetadata(locale), privacyMetadata(locale)]) {
        expect(meta.openGraph.images).toEqual([
          { url: `/og/${locale}.png`, width: 1200, height: 630, alt: copy[locale].meta.title },
        ]);
      }
    }
  });
});

describe("landingMetadata site url", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("falls back to localhost when the env var is empty", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(landingMetadata("en").metadataBase?.href).toBe("http://localhost:3000/");
  });
});

describe("landingMetadata typing", () => {
  it("is assignable to next's Metadata", () => {
    const metadata: Metadata = landingMetadata("en");
    expect(metadata.title).toBeDefined();
  });
});
