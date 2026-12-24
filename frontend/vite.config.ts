/// <reference types="vitest/config" />
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const apiPort = process.env.ACCOUNTABLE_API_PORT ?? "8000";
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? "5173");
const repoRoot = fileURLToPath(new URL("..", import.meta.url));

// The only settings the browser may see, named one by one rather than by prefix, so nothing
// else in .env (such as DATABASE_URL) can reach the bundle (Risk 6).
const BROWSER_SETTINGS = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "ACCOUNTABLE_AUTH_STAND_IN"];

/** Each browser setting from the process's environment, else the repo root's .env. */
function browserSettings(mode: string): Record<string, string> {
  const fromFile = loadEnv(mode, repoRoot, "");
  return Object.fromEntries(
    BROWSER_SETTINGS.map((name) => [
      `import.meta.env.${name}`,
      JSON.stringify(process.env[name] ?? fromFile[name] ?? ""),
    ]),
  );
}

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  define: browserSettings(mode),
  server: {
    port: webPort,
    strictPort: true,
    proxy: {
      "/api": `http://127.0.0.1:${apiPort}`,
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: { modules: { classNameStrategy: "non-scoped" } },
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**"],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
}));
