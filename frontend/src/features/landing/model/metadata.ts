import type { LandingMetadata, Locale } from "../types";
import { copy } from "./copy";
import { privacyPaths } from "./paths";
import { privacyCopy } from "./privacy-copy";

const openGraphLocale: Record<Locale, string> = {
  en: "en_US",
  es: "es_ES",
};

export function privacyMetadata(locale: Locale): LandingMetadata {
  const { title, description } = privacyCopy[locale].meta;
  return {
    title,
    description,
    metadataBase: new URL(
      process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
    ),
    alternates: {
      canonical: privacyPaths[locale],
      languages: { en: privacyPaths.en, es: privacyPaths.es, "x-default": privacyPaths.en },
    },
    openGraph: { title, description, locale: openGraphLocale[locale] },
  };
}

export function landingMetadata(locale: Locale): LandingMetadata {
  const { title, description } = copy[locale].meta;
  return {
    title,
    description,
    metadataBase: new URL(
      process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
    ),
    alternates: {
      canonical: locale === "en" ? "/" : "/es",
      languages: { en: "/", es: "/es", "x-default": "/" },
    },
    openGraph: { title, description, locale: openGraphLocale[locale] },
  };
}
