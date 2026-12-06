import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { api, reseed, startInMode } from "./helpers";

test.beforeAll(() => reseed());

const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function check(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
  const summary = results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
  expect(summary).toEqual([]);
}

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
        await check(page);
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
    await check(page);

    await page.goto("/");
    await page.getByRole("region", { name: "Revenue won" }).getByRole("button", { name: "View as table" }).click();
    await check(page);
  });
}

test("in dark mode, no violations with a row menu, a chart tooltip or a save message showing", async ({ page }) => {
  await startInMode(page, "dark");
  const [first] = await api<Array<{ name: string }>>("/deals");
  await page.goto("/deals");
  await page.getByRole("button", { name: `Actions for ${first.name}` }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await check(page);
  await page.keyboard.press("Escape");

  await page.goto("/");
  await page.getByRole("application", { name: "Deals won by month" }).focus();
  await expect(page.getByRole("region", { name: "Deals won by month" }).locator(".recharts-tooltip-wrapper > div")).toBeVisible();
  await check(page);
  await page.getByRole("application", { name: "Revenue won by month" }).focus();
  await expect(page.getByRole("region", { name: "Revenue won" }).locator(".recharts-tooltip-wrapper > div")).toBeVisible();
  await check(page);

  await page.getByRole("region", { name: "Follow-ups" }).getByRole("checkbox").first().click();
  await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
  await check(page);
});
