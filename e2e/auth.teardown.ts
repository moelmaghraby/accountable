// Removes the session auth.setup.ts saved once the tests that use it have run, pass or fail, so
// no token is left in the working tree for gitleaks to find.
import { rmSync } from "node:fs";
import { SIGNED_IN_STATE } from "../playwright.config";
import { test } from "./fixtures";

test("forget Sam Lee's saved session", () => {
  rmSync(SIGNED_IN_STATE, { force: true });
});
