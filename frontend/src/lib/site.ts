/** The public address of the site. Vercel gives the production domain to every build, so a deployment
 *  without NEXT_PUBLIC_SITE_URL still never points search engines at localhost. Server only. */
export function siteUrl(path = "/"): URL {
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const base = process.env.NEXT_PUBLIC_SITE_URL || (production ? `https://${production}` : "http://localhost:3000");
  return new URL(path, base);
}
