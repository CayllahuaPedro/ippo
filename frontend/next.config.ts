import path from "node:path";
import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers";

// Bun installs the workspace into one store at the repo root, so `next` itself
// resolves outside this folder. Both roots must reach the monorepo root, or
// Turbopack cannot find the Next package and Next walks up to the home-directory
// lockfile instead.
const monorepoRoot = path.join(__dirname, "..");

const nextConfig: NextConfig = {
  outputFileTracingRoot: monorepoRoot,
  turbopack: { root: monorepoRoot },

  // The book reader runs the extension's own Japanese pipeline (kuromoji plus
  // the JMdict lookups) and /api serves the Hono API, both shipped as
  // TypeScript source from the workspace.
  transpilePackages: ["ippo-extension", "@ippo/api"],

  // The dev badge parks itself in the bottom-left corner, which is where the
  // phone tab bar lives. Testing on a real device means it sits on top of the
  // SRS tab the whole time.
  devIndicators: false,

  headers: async () => [{ source: "/:path*", headers: securityHeaders(process.env) }],

  // Discover hotlinks each resource's own link-preview image, as a link
  // preview would; only those exact folders are proxied.
  images: {
    remotePatterns: [
      new URL("https://i.ytimg.com/vi/**"),
      new URL("https://tadoku.org/japanese/wp-content/uploads/**"),
      new URL("https://www3.nhk.or.jp/nhkworld/lesson/assets/images/**"),
      new URL("https://nihongoconteppei.com/wp-content/uploads/**"),
      new URL("https://www.erin.jpf.go.jp/assets/img/**"),
      new URL("https://yomujp.com/wp-content/uploads/**"),
    ],
  },
};

export default nextConfig;
