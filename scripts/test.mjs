// npm test: the type check, Vitest, pytest and Playwright, stopping at the first failure.
// npm run test:unit runs the first three; npm run test:e2e runs Playwright only.
import { setup, root } from "./setup.mjs";
import { run } from "./proc.mjs";

setup();

const unit = [
  ["TypeScript type check (frontend)", "npm", ["run", "typecheck", "--workspace", "frontend"]],
  ["TypeScript type check (end-to-end tests)", "npx", ["tsc", "--noEmit", "-p", "tsconfig.json"]],
  ["Frontend unit tests (Vitest)", "npm", ["run", "test", "--workspace", "frontend"]],
  ["Backend unit tests (pytest)", "uv", ["run", "--frozen", "pytest", "-q"]],
];
const e2e = [["End-to-end tests (Playwright)", "npx", ["playwright", "test"]]];

const args = process.argv.slice(2);
const extra = args.filter((a) => !a.startsWith("--unit") && !a.startsWith("--e2e"));
let steps = [...unit, ...e2e];
if (args.includes("--unit")) steps = unit;
if (args.includes("--e2e")) steps = e2e.map(([n, c, a]) => [n, c, [...a, ...extra]]);

for (const [name, command, commandArgs] of steps) {
  console.log(`\n=== ${name} ===\n`);
  const code = run(command, commandArgs, { cwd: root });
  if (code !== 0) {
    console.error(`\n${name} failed.`);
    process.exit(code);
  }
}
console.log("\nAll tests passed.");
