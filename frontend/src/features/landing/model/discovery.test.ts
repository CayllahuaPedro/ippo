import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "./copy";
import { llmsTxt, robots, sitemap, structuredData } from "./discovery";
import { landingMetadata, privacyMetadata } from "./metadata";

const SITE = "https://ippo.test";

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE));
afterEach(() => vi.unstubAllEnvs());

describe("sitemap", () => {
  it("lists each public page once, by its canonical address and with its alternates", () => {
    const absolute = (path: string) => new URL(path, SITE).href;
    const pages = [landingMetadata, privacyMetadata].flatMap((of) => [of("en"), of("es")]);

    expect(sitemap()).toEqual(
      pages.map(({ alternates: { canonical, languages } }) => ({
        url: absolute(canonical),
        alternates: {
          languages: {
            en: absolute(languages.en),
            es: absolute(languages.es),
            "x-default": absolute(languages["x-default"]),
          },
        },
      })),
    );
  });
});

describe("robots", () => {
  it("points at the sitemap and keeps crawlers out of the API only", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/api/" },
      sitemap: `${SITE}/sitemap.xml`,
    });
  });
});

describe("structured data", () => {
  it.each([
    ["en", `${SITE}/`],
    ["es", `${SITE}/es`],
  ] as const)("describes the %s landing with its own address and copy", (locale, url) => {
    const nodes = structuredData(locale)["@graph"];
    expect(nodes).toHaveLength(2);
    for (const node of nodes) {
      expect(node).toMatchObject({ url, inLanguage: locale, description: copy[locale].meta.description });
    }
  });
});

describe("llms.txt", () => {
  it("links every public page", () => {
    const text = llmsTxt();
    for (const { url } of sitemap()) expect(text).toContain(`(${url})`);
  });
});
