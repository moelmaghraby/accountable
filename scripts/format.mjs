// npm run format: fix the formatting of the frontend (Prettier) and the backend (ruff format).
import { setup, root } from "./setup.mjs";
import { run } from "./proc.mjs";

setup();
const frontend = run("npm", ["run", "format", "--workspace", "frontend"], { cwd: root });
const backend = run("uv", ["run", "--frozen", "ruff", "format"], { cwd: root });
process.exit(frontend || backend);
