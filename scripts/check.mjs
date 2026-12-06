// npm run check: gitleaks, Prettier, ESLint, ruff format, ruff check, ty and everything in npm test.
// Runs every step, even after a failure, then fails if any of them failed.
// npm run check:quick does the same without the end-to-end tests.
import { setup } from "./setup.mjs";
import { run } from "./proc.mjs";
import { e2eTestSteps, lintSteps, runSteps, secretSteps, unitTestSteps } from "./steps.mjs";

const quick = process.argv.includes("--quick");

function checkGitleaks() {
  if (run("gitleaks", ["version"], { stdio: "ignore" }) === 0) return;
  console.error(
    "npm run check needs gitleaks. Install it with `brew install gitleaks` on a Mac or " +
      "`winget install -e --id Gitleaks.Gitleaks` on Windows, or see https://github.com/gitleaks/gitleaks.",
  );
  process.exit(1);
}

setup();
checkGitleaks();

const failed = runSteps([
  ...secretSteps,
  ...lintSteps,
  ...unitTestSteps,
  ...(quick ? [] : e2eTestSteps),
]);
if (failed.length) {
  console.error(`\nThese checks failed:\n${failed.map((name) => `- ${name}`).join("\n")}`);
  process.exit(1);
}
console.log("\nAll checks passed.");
