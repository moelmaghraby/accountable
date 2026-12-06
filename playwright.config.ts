import { defineConfig } from "@playwright/test";
import { join } from "node:path";

// Test ports, so the tests never meet a running development copy.
export const API_PORT = 8100;
export const WEB_PORT = 5273;
export const TEST_DB_PATH = join(import.meta.dirname, "e2e", ".tmp", "accountable.db");

export default defineConfig({
  testDir: "e2e",
  // The tests share one database, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  // In CI, also write an HTML report to playwright-report/, which CI uploads if the run fails.
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "on-first-retry",
    timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
  },
  // perf.spec.ts loads the large data set, so it runs after everything else.
  // CI leaves it out: GitHub's shared runners are too slow and uneven for its limits.
  projects: [
    { name: "main", testIgnore: /perf\.spec\.ts/ },
    ...(process.env.CI
      ? []
      : [{ name: "perf", testMatch: /perf\.spec\.ts/, dependencies: ["main"] }]),
  ],
  webServer: [
    {
      command: "node e2e/start-api.mjs",
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: { ...process.env, ACCOUNTABLE_API_PORT: String(API_PORT) } as Record<string, string>,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // --bypass-lock: Vite 8 otherwise refuses to start while `npm run dev` is running.
      command: "npm run dev --workspace frontend -- --bypass-lock",
      url: `http://localhost:${WEB_PORT}/`,
      env: {
        ...process.env,
        ACCOUNTABLE_API_PORT: String(API_PORT),
        ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
      } as Record<string, string>,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
