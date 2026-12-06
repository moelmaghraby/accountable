// npm test: the type checks, Vitest, pytest and Playwright, stopping at the first failure.
// The unit tests fail if they cover less than 80% of the code.
// npm run test:unit runs all but Playwright; npm run test:e2e runs Playwright only.
import { setup } from "./setup.mjs";
import { e2eTestSteps, runSteps, unitTestSteps } from "./steps.mjs";

setup();

const args = process.argv.slice(2);
const extra = args.filter((a) => !a.startsWith("--unit") && !a.startsWith("--e2e"));
let steps = [...unitTestSteps, ...e2eTestSteps];
if (args.includes("--unit")) steps = unitTestSteps;
if (args.includes("--e2e")) steps = e2eTestSteps.map(([n, c, a]) => [n, c, [...a, ...extra]]);

const [failed] = runSteps(steps, { stopAtFirstFailure: true });
if (failed) {
  console.error(`\n${failed} failed.`);
  process.exit(1);
}
console.log("\nAll tests passed.");
