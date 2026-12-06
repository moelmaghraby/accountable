// The steps of npm test and npm run check, and a runner for them.
import { root } from "./setup.mjs";
import { run } from "./proc.mjs";

const uv = (...args) => ["uv", ["run", "--frozen", ...args]];
const frontend = (script) => ["npm", ["run", script, "--workspace", "frontend"]];

export const secretSteps = [
  ["Secrets in every branch's history (gitleaks)", "gitleaks", ["git", "--no-banner", "--redact", "--log-opts=--all", "."]],
  ["Secrets in the working tree (gitleaks)", "gitleaks", ["dir", "--no-banner", "--redact", "."]],
];

export const lintSteps = [
  ["Frontend formatting (Prettier)", ...frontend("format:check")],
  ["Backend formatting (ruff format)", ...uv("ruff", "format", "--check")],
  ["Frontend lint (ESLint)", ...frontend("lint")],
  ["Backend lint (ruff check)", ...uv("ruff", "check")],
  ["Backend type check (ty)", ...uv("ty", "check")],
];

// The unit tests fail if they cover less than 80% of the code.
export const unitTestSteps = [
  ["TypeScript type check (frontend)", ...frontend("typecheck")],
  ["TypeScript type check (end-to-end tests)", "npx", ["tsc", "--noEmit", "-p", "tsconfig.json"]],
  ["Frontend unit tests and coverage (Vitest)", ...frontend("test:coverage")],
  ["Backend unit tests and coverage (pytest)", ...uv("pytest", "-q", "--cov")],
];

export const e2eTestSteps = [["End-to-end tests (Playwright)", "npx", ["playwright", "test"]]];

/** Run steps in order and return the names of the ones that failed. */
export function runSteps(steps, { stopAtFirstFailure = false } = {}) {
  const failed = [];
  for (const [name, command, args] of steps) {
    console.log(`\n=== ${name} ===\n`);
    if (run(command, args, { cwd: root }) === 0) continue;
    failed.push(name);
    if (stopAtFirstFailure) break;
  }
  return failed;
}
