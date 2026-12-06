import { expect, test } from "./fixtures";
import { api, column, expectNoAxeViolations, reseed, startInMode } from "./helpers";

test.beforeAll(async () => {
  reseed();
  // There's no command for an empty database, so delete every record through the API.
  for (const deal of await api<Array<{ id: number }>>("/deals")) await api(`/deals/${deal.id}`, { method: "DELETE" });
  for (const contact of await api<Array<{ id: number }>>("/contacts")) await api(`/contacts/${contact.id}`, { method: "DELETE" });
  for (const organization of await api<Array<{ id: number }>>("/organizations")) {
    await api(`/organizations/${organization.id}`, { method: "DELETE" });
  }
});
test.afterAll(() => reseed());

test("each table says what's missing, with a button", async ({ page }) => {
  const tables: Array<[string, string, string]> = [
    ["/deals", "No deals yet. Add your first deal to start your pipeline.", "New deal"],
    ["/contacts", "No contacts yet. Add the people you sell to and keep track of every conversation.", "New contact"],
    ["/organizations", "No organizations yet. Add your first organization to keep track of who you sell to.", "New organization"],
  ];
  for (const [address, message, button] of tables) {
    await page.goto(address);
    const panel = page.getByText(message).locator("..");
    await expect(page.getByText(message)).toBeVisible();
    await panel.getByRole("button", { name: button }).click();
    await expect(page.getByRole("dialog", { name: button })).toBeVisible();
    await page.keyboard.press("Escape");
  }
});

test("the board's columns", async ({ page }) => {
  await page.goto("/pipeline");
  for (const label of ["New", "Qualified", "Proposal", "Negotiation"] as const) {
    await expect(column(page, label)).toContainText(`No deals in ${label}.`);
    await expect(column(page, label).getByRole("button", { name: "Add deal", exact: true })).toBeVisible();
  }
  await expect(column(page, "Won")).toContainText("No deals won in the last 90 days.");
  await expect(column(page, "Lost")).toContainText("No deals lost in the last 90 days.");
  await column(page, "Proposal").getByRole("button", { name: "Add deal", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "New deal" }).getByRole("combobox", { name: /Stage/ })).toHaveValue("proposal");
});

test("the dashboard's panels and charts", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("No deals won in the last 12 months.")).toHaveCount(2); // both charts, axes still drawn
  const revenue = page.getByRole("application", { name: "Revenue won by month" });
  await expect(revenue.getByText("$0", { exact: true })).toBeVisible();
  await expect(revenue.getByText("$100k", { exact: true })).toBeVisible();
  await expect(revenue.getByText("Dec", { exact: true })).toBeVisible();
  await expect(page.getByText("No follow-ups due. You're up to date.")).toBeVisible();
  await expect(page.getByText("No open deals. Add a deal to start your pipeline.")).toBeVisible();
  await expect(page.getByText("No deals yet. The funnel fills in as deals move through the stages.")).toBeVisible();
  await expect(page.getByText("Nothing logged yet. Log a call, email or note on a contact or deal.")).toBeVisible();
  await expect(page.locator("dl > div", { hasText: "Win rate" }).locator("dd").first()).toHaveText("–");
});

// The other accessibility checks run on the sample data, so these states need their own (A11Y-3).
for (const mode of ["light", "dark"] as const) {
  test(`no WCAG 2 AA violations in the empty pages, charts and chart tables, in ${mode} mode`, async ({ page }) => {
    await startInMode(page, mode);
    for (const address of ["/pipeline", "/deals", "/contacts", "/organizations", "/"]) {
      await page.goto(address);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expectNoAxeViolations(page);
    }
    for (const chart of ["Revenue won", "Deals won by month"]) {
      await page.getByRole("region", { name: chart }).getByRole("button", { name: "View as table" }).click();
    }
    await expect(page.getByText("No deals won in the last 12 months.")).toHaveCount(2);
    await expectNoAxeViolations(page);
  });
}

test("a timeline, and a search with no matches", async ({ page }) => {
  const { id } = await api("/contacts", { method: "POST", body: { name: "Only Contact" } });
  await page.goto(`/contacts/${id}`);
  await expect(page.getByText("Nothing logged yet. Log a call, email or note to keep track.")).toBeVisible();
  await expect(page.getByText("Only Contact isn't the main contact on any deal yet.")).toBeVisible();

  await page.goto("/contacts?q=smth");
  await expect(page.getByText('No contacts match "smth".')).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page.getByRole("link", { name: "Only Contact" })).toBeVisible();
});
