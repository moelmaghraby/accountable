import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { api, dialog, expectToast, isoDay, money, reseed, unique } from "./helpers";

test.beforeAll(() => reseed());

function figure(page: Page, label: string) {
  return page.locator("dl > div", { hasText: label }).locator("dd").first();
}

function percent(share: number | null) {
  return share === null ? "–" : `${Math.round(share * 100)}%`;
}

test("the four headline figures match the API", async ({ page }) => {
  const { headline } = await api("/dashboard");
  await page.goto("/");
  await expect(figure(page, "Open pipeline")).toHaveText(money(headline.open_pipeline_cents));
  await expect(figure(page, "Expected revenue")).toHaveText(money(headline.expected_cents));
  await expect(figure(page, "Revenue won this month")).toHaveText(money(headline.won_this_month_cents));
  await expect(figure(page, "Win rate")).toHaveText(percent(headline.win_rate));
  await expect(page.getByText(`vs ${money(headline.won_last_month_cents)} last month`)).toBeVisible();
});

test("12 months in each chart, five funnel rows and four stage blocks", async ({ page }) => {
  const dashboard = await api("/dashboard");
  await page.goto("/");
  const revenue = page.getByRole("application", { name: "Revenue won by month" });
  const deals = page.getByRole("application", { name: "Deals won by month" });
  await expect(revenue.locator(".recharts-xAxis .recharts-cartesian-axis-tick")).toHaveCount(12);
  await expect(deals.locator(".recharts-xAxis .recharts-cartesian-axis-tick")).toHaveCount(12);
  await expect(deals.locator(".recharts-bar-rectangle")).toHaveCount(12);

  const funnel = page.getByRole("region", { name: "Sales funnel" }).getByRole("listitem");
  await expect(funnel).toHaveCount(5);
  for (const [index, row] of dashboard.funnel.entries()) {
    await expect(funnel.nth(index)).toContainText(`${money(row.value_cents)} · ${percent(row.share)}`);
  }
  const blocks = page.getByRole("region", { name: "Pipeline by stage" }).getByRole("listitem");
  await expect(blocks).toHaveCount(4);
  for (const [index, block] of dashboard.pipeline_by_stage.entries()) {
    await expect(blocks.nth(index)).toContainText(money(block.value_cents));
    await expect(blocks.nth(index)).toContainText(`Expected ${money(block.expected_cents)}`);
  }
  const total = dashboard.months.reduce((sum: number, m: { revenue_cents: number }) => sum + m.revenue_cents, 0);
  await expect(page.getByText(new RegExp(`^${money(total).replace("$", "\\$")} won from`))).toBeVisible();
  await expect(page.getByRole("region", { name: "Recent activity" }).getByRole("listitem")).toHaveCount(10);
});

test("focusing a chart shows its tooltip, and the arrow keys move it", async ({ page }) => {
  const { months } = await api("/dashboard");
  const long = (iso: string) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  await page.goto("/");
  await page.getByRole("application", { name: "Revenue won by month" }).focus();
  const tooltip = page.locator(".recharts-tooltip-wrapper").first();
  await expect(tooltip).toContainText(long(months[0].month));
  await expect(tooltip).toContainText(money(months[0].revenue_cents));
  await page.keyboard.press("ArrowRight");
  await expect(tooltip).toContainText(long(months[1].month));
  await expect(tooltip).toContainText(`${months[1].deals_won} deal`);
});

test('"View as table" shows the same figures', async ({ page }) => {
  const { months } = await api("/dashboard");
  await page.goto("/");
  const revenue = page.getByRole("region", { name: "Revenue won" });
  await revenue.getByRole("button", { name: "View as table" }).click();
  const rows = revenue.getByRole("table").getByRole("row");
  await expect(rows).toHaveCount(13);
  for (const [index, month] of months.entries()) {
    await expect(rows.nth(index + 1)).toContainText(money(month.revenue_cents));
    await expect(rows.nth(index + 1).getByRole("cell").first()).toHaveText(String(month.deals_won));
  }
  await revenue.getByRole("button", { name: "View as chart" }).click();
  await expect(page.getByRole("application", { name: "Revenue won by month" })).toBeVisible();
});

test("clicking a stage block opens the Pipeline", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /^Proposal: .*open the pipeline$/ }).click();
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(page.getByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
});

test("a follow-up logged elsewhere shows when you come back", async ({ page }) => {
  const contacts = await api<Array<{ id: number }>>("/contacts");
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Follow-ups" })).toBeVisible();
  await page.goto(`/contacts/${contacts[3].id}`);
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const form = dialog(page, "Log activity");
  const description = unique("Promised a revised proposal");
  await form.getByRole("textbox", { name: /Description/ }).fill(description);
  await form.getByLabel("Follow-up date").fill(isoDay(1));
  await form.getByRole("button", { name: "Log activity" }).click();
  await expectToast(page, "Activity logged");
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(page.getByRole("list", { name: /^Next 7 days/ }).getByText(description)).toBeVisible();
  await expect(page.getByRole("region", { name: "Recent activity" }).getByText(description)).toBeVisible();
});
