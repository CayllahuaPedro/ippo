import type { Locale } from "../types";

/** Where each localized page lives, so switchers and links stay on the same page. */
export type LocalePaths = Record<Locale, string>;

export const homePaths: LocalePaths = { en: "/", es: "/es" };

export const privacyPaths: LocalePaths = { en: "/privacy", es: "/es/privacy" };
