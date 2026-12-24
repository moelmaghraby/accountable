// Starts the backend for the end-to-end tests on a fresh test database in e2e/.tmp/,
// so each run begins from new sample data and never touches the user's database.
// playwright.config.ts gives it the stand-in sign-in's settings.
import { mkdirSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const tmp = join(here, ".tmp");
const dbPath = join(tmp, "accountable.db");
const port = process.env.ACCOUNTABLE_API_PORT ?? "8100";

mkdirSync(tmp, { recursive: true });
for (const suffix of ["", "-wal", "-shm"]) rmSync(dbPath + suffix, { force: true });

const child = spawn(
  "uv",
  ["run", "--frozen", "uvicorn", "accountable.main:app", "--host", "127.0.0.1", "--port", port],
  {
    cwd: root,
    // Relative to the repo root, so it's the file removed above.
    env: { ...process.env, DATABASE_URL: "sqlite:///e2e/.tmp/accountable.db" },
    stdio: "inherit",
    shell: process.platform === "win32",
  },
);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 0));
