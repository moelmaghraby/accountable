// Starts the backend for the end-to-end tests on a fresh test database in e2e/.tmp/,
// so each run begins from new sample data and never touches the user's database.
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
    env: { ...process.env, ACCOUNTABLE_DB_PATH: dbPath },
    stdio: "inherit",
    shell: process.platform === "win32",
  },
);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 0));
