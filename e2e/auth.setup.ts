// Signs in as Sam Lee once, through the sign-in screen, and saves the session for every other
// test to start with (playwright.config.ts).
import { SIGNED_IN_STATE } from "../playwright.config";
import { test } from "./fixtures";
import { SAM, signIn } from "./helpers";

test("sign in as Sam Lee", async ({ page }) => {
  await signIn(page, SAM);
  await page.context().storageState({ path: SIGNED_IN_STATE });
});
