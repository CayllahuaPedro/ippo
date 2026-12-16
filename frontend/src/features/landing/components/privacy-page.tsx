import Link from "next/link";
import { copy as allCopy } from "../model/copy";
import { homePaths, privacyPaths } from "../model/paths";
import { privacyCopy } from "../model/privacy-copy";
import type { Locale } from "../types";
import { LandingFooter } from "./landing-footer";
import { LandingHeader } from "./landing-header";

export function PrivacyPage({ locale }: { locale: Locale }) {
  const copy = allCopy[locale];
  const privacy = privacyCopy[locale];

  return (
    <div className="min-h-svh bg-ground text-ink">
      <LandingHeader locale={locale} copy={copy.switcher} hrefs={privacyPaths} linkHome />
      <main className="mx-auto w-full max-w-[1080px] px-4 sm:px-8 lg:px-12">
        <article className="max-w-[42rem] py-[56px]">
          <h1 className="text-[32px] leading-[1.1] font-medium tracking-[-0.015em] sm:text-[40px]">
            {privacy.title}
          </h1>
          <p className="mt-3 text-[14px] text-faint">{privacy.updated}</p>
          <p className="mt-8 text-[17px] leading-[1.6]">{privacy.intro}</p>
          {privacy.sections.map((section) => (
            <section key={section.title} className="mt-10 border-t border-hairline pt-8">
              <h2 className="text-[20px] font-medium">{section.title}</h2>
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph} className="mt-3 text-[16px] leading-[1.65] text-muted">
                  {paragraph}
                </p>
              ))}
              {section.items && (
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[16px] leading-[1.6] text-muted">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          <p className="mt-12">
            <Link href={homePaths[locale]} className="text-[15px] text-ink underline">
              {privacy.back}
            </Link>
          </p>
        </article>
      </main>
      <div className="mx-auto w-full max-w-[1080px] px-4 sm:px-8 lg:px-12">
        <LandingFooter locale={locale} copy={copy} hrefs={privacyPaths} />
      </div>
    </div>
  );
}
