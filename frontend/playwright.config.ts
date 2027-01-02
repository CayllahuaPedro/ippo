import { defineConfig, devices } from "@playwright/test";
import { SITE, SITE_ENV } from "./e2e/support/env";

export default defineConfig({
  testDir: "e2e",
  outputDir: "e2e-results",
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { baseURL: SITE, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  webServer: {
    command:
      "bun e2e/support/create-database.ts && bun run --cwd ../api db:migrate && bun run build && bun run start",
    url: `${SITE}/api/health`,
    env: SITE_ENV,
    timeout: 240_000,
    // A server already on this port could be running older code.
    reuseExistingServer: false,
  },
});
