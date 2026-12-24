// npm start: run Accountable the way Render runs it (RUN-6, DEPLOY-1): one process, with FastAPI
// serving the built frontend and the API on PORT (8000 by default). It installs nothing: on Render
// the build has done that, and on this computer npm run dev or npm test has.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { root } from "./setup.mjs";
import { loadEnv, requireSettings } from "./env.mjs";
import { start, stop } from "./proc.mjs";

loadEnv(root);
requireSettings(root, { command: "npm start" });

if (!existsSync(join(root, "frontend", "dist", "index.html"))) {
  console.warn(
    "There's no built frontend in frontend/dist, so only the API will answer. Run npm run build first.",
  );
}

const port = process.env.PORT || "8000";
const app = start(
  "api",
  "uv",
  [
    "run",
    "--frozen",
    "--no-sync",
    "uvicorn",
    "accountable.main:app",
    "--host",
    "0.0.0.0",
    "--port",
    port,
  ],
  { cwd: root },
);

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, async () => {
    stopping = true;
    await stop(app);
    process.exit(0);
  });
}
app.on("exit", (code) => {
  if (stopping) return;
  console.error(`Accountable stopped (exit code ${code}).`);
  process.exit(code || 1);
});
console.log(`Starting Accountable on port ${port}: http://localhost:${port}`);
