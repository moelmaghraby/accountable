import { defineConfig } from "@playwright/test";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Test ports, so the tests never meet a running development copy.
export const API_PORT = 8100;
export const WEB_PORT = 5273;
export const AUTH_PORT = 8200;
// Where auth.setup.ts keeps Sam Lee's session for every other test: outside the repo, so a run
// that's stopped before its cleanup never leaves a token in the tree.
export const SIGNED_IN_STATE = join(tmpdir(), "accountable-e2e", "sam.json");

// The stand-in for Supabase Auth (RUN-5, decision 22). These win over the environment and any
// .env, so the tests never reach Supabase or the shared database.
const standIn = {
  SUPABASE_URL: `http://127.0.0.1:${AUTH_PORT}`,
  SUPABASE_PUBLISHABLE_KEY: "local-stand-in",
  ACCOUNTABLE_AUTH_STAND_IN: "1",
};

const env = (settings: Record<string, string>) =>
  ({ ...process.env, ...settings }) as Record<string, string>;

export default defineConfig({
  testDir: "e2e",
  // The tests share one database, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "on-first-retry",
    timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
  },
  // setup signs in once; the rest start signed in as Sam Lee, and cleanup removes the session.
  // perf.spec.ts loads the large data set, so it runs after everything else.
  // CI leaves it out: GitHub's shared runners are too slow and uneven for its limits.
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/, teardown: "cleanup" },
    { name: "cleanup", testMatch: /auth\.teardown\.ts/ },
    {
      name: "main",
      testIgnore: /perf\.spec\.ts/,
      dependencies: ["setup"],
      use: { storageState: SIGNED_IN_STATE },
    },
    ...(process.env.CI
      ? []
      : [
          {
            name: "perf",
            testMatch: /perf\.spec\.ts/,
            dependencies: ["setup", "main"],
            use: { storageState: SIGNED_IN_STATE },
          },
        ]),
  ],
  webServer: [
    {
      command: "node scripts/auth-stand-in.mjs",
      url: `${standIn.SUPABASE_URL}/auth/v1/.well-known/jwks.json`,
      env: env(standIn),
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: "node e2e/start-api.mjs",
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: env({ ...standIn, ACCOUNTABLE_API_PORT: String(API_PORT) }),
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // --bypass-lock: Vite 8 otherwise refuses to start while `npm run dev` is running.
      command: "npm run dev --workspace frontend -- --bypass-lock",
      url: `http://localhost:${WEB_PORT}/`,
      env: env({
        ...standIn,
        ACCOUNTABLE_API_PORT: String(API_PORT),
        ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
      }),
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
