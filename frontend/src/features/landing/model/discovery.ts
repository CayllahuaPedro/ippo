import type { MetadataRoute } from "next";
import type { Graph } from "schema-dts";
import { siteUrl } from "@/lib/site";
import type { Locale } from "../types";
import { copy } from "./copy";
import { homePaths, type LocalePaths, privacyPaths } from "./paths";

const LOCALES: Locale[] = ["en", "es"];

/** Every page a search engine should list: the rest of the site is `noindex`. */
export function sitemap(): MetadataRoute.Sitemap {
  return [homePaths, privacyPaths].flatMap((paths: LocalePaths) => {
    const languages = {
      en: siteUrl(paths.en).href,
      es: siteUrl(paths.es).href,
      "x-default": siteUrl(paths.en).href,
    };
    return LOCALES.map((locale) => ({ url: languages[locale], alternates: { languages } }));
  });
}

/** App pages stay crawlable on purpose: a crawler has to open one to see its `noindex`. */
export function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: siteUrl("/sitemap.xml").href,
  };
}

/** What the landing says about itself, as schema.org data. Only facts the page shows. */
export function structuredData(locale: Locale): Graph {
  const url = siteUrl(homePaths[locale]).href;
  const description = copy[locale].meta.description;
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": `${url}#website`, url, name: "Ippo", description, inLanguage: locale },
      {
        "@type": "WebApplication",
        "@id": `${url}#app`,
        url,
        name: "Ippo",
        description,
        inLanguage: locale,
        applicationCategory: "EducationalApplication",
        sameAs: copy[locale].footer.repoUrl,
      },
    ],
  };
}

/** https://llmstxt.org */
export function llmsTxt(): string {
  const { hero, helps, footer } = copy.en;
  const link = (title: string, path: string) => `- [${title}](${siteUrl(path).href})`;
  return [
    "# Ippo",
    `> ${hero.lede}`,
    helps.items.map(({ title, body }) => `- ${title}: ${body}`).join("\n"),
    "## Pages",
    [
      link("Home", homePaths.en),
      link("Home in Spanish", homePaths.es),
      link("Privacy", privacyPaths.en),
      link("Privacy in Spanish", privacyPaths.es),
    ].join("\n"),
    "## Source",
    `- [Repository, AGPL](${footer.repoUrl})`,
  ].join("\n\n") + "\n";
}
