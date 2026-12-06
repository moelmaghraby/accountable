// npm run dev: set up, then start the backend and the frontend together.
import { setup, root } from "./setup.mjs";
import { start, stop, waitFor } from "./proc.mjs";

setup();

const apiPort = process.env.ACCOUNTABLE_API_PORT ?? "8000";
const webPort = process.env.ACCOUNTABLE_WEB_PORT ?? "5173";
const env = { ACCOUNTABLE_API_PORT: apiPort, ACCOUNTABLE_WEB_PORT: webPort };

const api = start(
  "api",
  "uv",
  ["run", "--frozen", "uvicorn", "accountable.main:app", "--host", "127.0.0.1", "--port", apiPort],
  { cwd: root, env },
);
const web = start("web", "npm", ["run", "dev", "--workspace", "frontend"], { cwd: root, env });

let stopping = false;
async function shutdown(code) {
  if (stopping) return;
  stopping = true;
  await Promise.all([stop(api), stop(web)]);
  process.exit(code);
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => shutdown(0));
}
for (const [name, child] of [["backend", api], ["frontend", web]]) {
  child.on("exit", (code) => {
    if (!stopping) {
      console.error(`The ${name} stopped unexpectedly (exit code ${code}).`);
      shutdown(code || 1);
    }
  });
}

const [apiUp, webUp] = await Promise.all([
  waitFor(`http://127.0.0.1:${apiPort}/api/health`),
  waitFor(`http://localhost:${webPort}/`),
]);
if (!apiUp || !webUp) {
  console.error("Accountable didn't start in time. See the messages above.");
  await shutdown(1);
} else {
  console.log(`\nAccountable is running at http://localhost:${webPort}\nPress Ctrl+C to stop.\n`);
}
