// npm run seed: reset the database to the sample data. Pass --yes to skip the
// question and --large for the large data set.
import { setup, root } from "./setup.mjs";
import { run } from "./proc.mjs";

setup();
process.exit(run("uv", ["run", "--frozen", "python", "-m", "accountable.seed", ...process.argv.slice(2)], { cwd: root }));
