// npm run seed: reset the database npm run dev uses, the shared one in .env, to the sample data
// (SEED-4). --local resets data/accountable.db, the one npm run dev:local uses, and needs no .env.
// --yes skips the question and --large loads the large data set (SEED-5).
import { setup, root } from "./setup.mjs";
import { loadEnv, requireSettings } from "./env.mjs";
import { run } from "./proc.mjs";

const args = process.argv.slice(2);

setup();
if (!args.includes("--local")) {
  loadEnv(root);
  requireSettings(root, {
    command: "npm run seed",
    names: ["DATABASE_URL"],
    otherwise: "To reset the local copy that npm run dev:local uses, run npm run seed -- --local.",
  });
}
process.exit(
  run("uv", ["run", "--frozen", "python", "-m", "accountable.seed", ...args], { cwd: root }),
);
