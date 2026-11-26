import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

/**
 * E2E with the mock LLM and an in-memory database: no Neon, no LLM, no network.
 * `npm run e2e` builds the app and starts it on port 3100.
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: "*.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["line"], ["html", { open: "never" }]] : "line",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "he-IL",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "mobile",
      testMatch: "mobile.spec.ts",
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
    {
      name: "desktop",
      testMatch: "desktop.spec.ts",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
    env: {
      LLM_MOCK: "1",
      DATABASE_URL: "pglite:memory",
      RATE_LIMIT_PER_HOUR: "10000",
      LLM_DAILY_LIMIT: "100000",
      EXPORT_LIMIT_PER_HOUR: "10000",
      // A fake client id shows the Google button; tests block the Google script.
      NEXT_PUBLIC_GOOGLE_CLIENT_ID: "e2e-client.apps.googleusercontent.com",
    },
  },
});
