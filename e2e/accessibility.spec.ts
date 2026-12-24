import { expect, test } from "./fixtures";
import {
  api,
  expectNoAxeViolations,
  REFUSED_REQUEST,
  reseed,
  SIGN_IN_STATES,
  SIGNED_OUT,
  startInMode,
} from "./helpers";

test.beforeAll(() => reseed());

// Every check runs in light mode and in dark mode (MODE-4, A11Y-3).
for (const mode of ["light", "dark"] as const) {
  test(`no WCAG 2 AA violations, and one h1, on every page, in ${mode} mode`, async ({ page }) => {
    await startInMode(page, mode);
    const [deal] = await api<Array<{ id: number }>>("/deals");
    const [contact] = await api<Array<{ id: number }>>("/contacts");
    const [organization] = await api<Array<{ id: number }>>("/organizations");
    const pages = [
      "/",
      "/pipeline",
      "/deals",
      "/contacts",
      "/organizations",
      `/deals/${deal.id}`,
      `/contacts/${contact.id}`,
      `/organizations/${organization.id}`,
      "/no-such-page",
    ];
    for (const address of pages) {
      await test.step(address, async () => {
        await page.goto(address);
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await page.waitForLoadState("networkidle");
        await expectNoAxeViolations(page);
      });
    }
  });

  test(`no violations in an open form dialog, or in a table viewed as a table, in ${mode} mode`, async ({ page }) => {
    await startInMode(page, mode);
    await page.goto("/deals");
    await page.getByRole("button", { name: "New deal" }).click();
    await expect(page.getByRole("dialog", { name: "New deal" })).toBeVisible();
    await page.getByRole("button", { name: "Save deal" }).click(); // with its error messages showing
    await expect(page.getByText("Enter a name")).toBeVisible();
    await expectNoAxeViolations(page);

    await page.goto("/");
    await page.getByRole("region", { name: "Revenue won" }).getByRole("button", { name: "View as table" }).click();
    await expectNoAxeViolations(page);
  });
}

test("in dark mode, no violations with a row menu, a chart tooltip or a save message showing", async ({ page }) => {
  await startInMode(page, "dark");
  const [first] = await api<Array<{ name: string }>>("/deals");
  await page.goto("/deals");
  await page.getByRole("button", { name: `Actions for ${first.name}` }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await expectNoAxeViolations(page);
  await page.keyboard.press("Escape");

  await page.goto("/");
  await page.getByRole("application", { name: "Deals won by month" }).focus();
  await expect(page.getByRole("region", { name: "Deals won by month" }).locator(".recharts-tooltip-wrapper > div")).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByRole("application", { name: "Revenue won by month" }).focus();
  await expect(page.getByRole("region", { name: "Revenue won" }).locator(".recharts-tooltip-wrapper > div")).toBeVisible();
  await expectNoAxeViolations(page);

  await page.getByRole("region", { name: "Follow-ups" }).getByRole("checkbox").first().click();
  await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
  await expectNoAxeViolations(page);
});

// The sign-in screen, signed out: empty, with errors and after a session ends (AUTH-2, AUTH-5, RUN-5).
test.describe("the sign-in screen", () => {
  test.use({ storageState: SIGNED_OUT });

  for (const mode of ["light", "dark"] as const) {
    test(`no WCAG 2 AA violations, and one h1, in each of its states, in ${mode} mode`, async ({ page, allowConsole }) => {
      allowConsole(REFUSED_REQUEST);
      await startInMode(page, mode);
      for (const [state, reach] of SIGN_IN_STATES) {
        await test.step(state, async () => {
          await reach(page);
          await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
          await expectNoAxeViolations(page);
        });
      }
    });
  }
});
