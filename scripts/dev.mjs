// npm run dev: set up, then start the backend and the frontend together, with the settings in .env.
// npm run dev:local (--local) does the same on data/accountable.db, with the stand-in for
// Supabase Auth in place of the real one, and needs no .env (RUN-5).
import { setup, root } from "./setup.mjs";
import { loadEnv, requireSettings } from "./env.mjs";
import { start, stop, waitFor } from "./proc.mjs";
import { standInPassword, standInPeople, startAuthStandIn } from "./auth-stand-in.mjs";

const local = process.argv.includes("--local");
const apiPort = process.env.ACCOUNTABLE_API_PORT ?? "8000";
const webPort = process.env.ACCOUNTABLE_WEB_PORT ?? "5173";
const authPort = process.env.ACCOUNTABLE_AUTH_PORT ?? "8001";

/**
 * The settings for dev:local. They win over the environment, so nothing can point it at
 * Supabase. The backend makes data/ when it isn't there.
 */
function localSettings() {
  return {
    DATABASE_URL: "sqlite:///data/accountable.db",
    SUPABASE_URL: `http://127.0.0.1:${authPort}`,
    SUPABASE_PUBLISHABLE_KEY: "local-stand-in",
    ACCOUNTABLE_AUTH_STAND_IN: "1",
  };
}

function sharedSettings() {
  loadEnv(root);
  requireSettings(root, {
    command: "npm run dev",
    otherwise: "To run Accountable on this computer only, without Supabase, use npm run dev:local.",
  });
  return {};
}

setup();
const settings = local ? localSettings() : sharedSettings();
const env = { ...settings, ACCOUNTABLE_API_PORT: apiPort, ACCOUNTABLE_WEB_PORT: webPort };

const authStandIn = local
  ? await startAuthStandIn({
      url: settings.SUPABASE_URL,
      log: (line) => console.log(`[auth] ${line}`),
    }).catch((error) => {
      console.error(
        `The stand-in for Supabase Auth couldn't start on port ${authPort}: ${error.message}`,
      );
      process.exit(1);
    })
  : null;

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
  authStandIn?.closeAllConnections();
  authStandIn?.close();
  await Promise.all([stop(api), stop(web)]);
  process.exit(code);
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => shutdown(0));
}
for (const [name, child] of [
  ["backend", api],
  ["frontend", web],
]) {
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
  const people = standInPeople.map((person) => person.email).join(" or ");
  const signIn = local
    ? `This is a local copy on data/accountable.db. Sign in as ${people} with the password ${standInPassword}.\n`
    : "";
  console.log(
    `\nAccountable is running at http://localhost:${webPort}\n${signIn}Press Ctrl+C to stop.\n`,
  );
}
