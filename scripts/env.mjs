// Accountable's settings: loads .env from the repo root, and says in plain words which are missing.
// Node built-in modules only, so this runs before anything is installed.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
// A default import, not a named one: on a Node too old to have parseEnv, setup's own
// "Accountable needs Node 24" message runs before this module fails.
import util from "node:util";

export const settingNames = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"];

/** Load `dir/.env` into the process's environment, as loadEnvFile does. */
export function loadEnv(dir) {
  return loadEnvFile(join(dir, ".env"));
}

/**
 * Load a file of settings into the process's environment. A setting the environment already
 * has wins over the file. Returns whether there was a file.
 */
export function loadEnvFile(path) {
  if (!existsSync(path)) return false;
  const fromFile = util.parseEnv(readFileSync(path, "utf8"));
  for (const [name, value] of Object.entries(fromFile)) {
    if (!process.env[name]) process.env[name] = value;
  }
  return true;
}

/** The names in `names` that have no value in the process's environment. */
export function missingSettings(names = settingNames) {
  return names.filter((name) => !process.env[name]);
}

function inWords(names) {
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** The plain-words message for settings that are missing (RUN-1). */
export function missingSettingsMessage({ command, missing, hasEnvFile, otherwise }) {
  const lines = hasEnvFile
    ? [
        `${command} needs ${inWords(missing)} in .env, and ${missing.length === 1 ? "it isn't" : "they aren't"} set.`,
      ]
    : [
        `${command} needs a .env file at the top of the repo with ${inWords(missing)}.`,
        "Copy .env.example to .env and fill in the values from your Supabase project.",
      ];
  if (otherwise) lines.push(otherwise);
  return lines.join("\n");
}

/** Stop the script with a plain message if any of `names` is missing. */
export function requireSettings(dir, { command, names = settingNames, otherwise }) {
  const missing = missingSettings(names);
  if (missing.length === 0) return;
  const hasEnvFile = existsSync(join(dir, ".env"));
  console.error(missingSettingsMessage({ command, missing, hasEnvFile, otherwise }));
  process.exit(1);
}
