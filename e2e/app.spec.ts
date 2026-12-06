import { expect, test } from "./fixtures";
import { api, reseed, unique } from "./helpers";

test.beforeAll(() => reseed());

const SECTIONS = ["Dashboard", "Pipeline", "Deals", "Contacts", "Organizations"];

test("opening / lands on the dashboard with sample data in every panel", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expect(page.locator("dl > div")).toHaveCount(4);
  await expect(page.getByRole("application", { name: "Revenue won by month" })).toBeVisible();
  await expect(page.getByRole("application", { name: "Deals won by month" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Pipeline by stage" }).getByRole("listitem")).toHaveCount(4);
  await expect(page.getByRole("region", { name: "Sales funnel" }).getByRole("listitem")).toHaveCount(5);
  await expect(page.getByRole("list", { name: /^Overdue/ }).getByRole("listitem").first()).toBeVisible();
  await expect(page.getByRole("list", { name: /^Next 7 days/ }).getByRole("listitem").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Recent activity" }).getByRole("listitem")).toHaveCount(10);
});

test("the top bar links reach all five sections, in order, with the current one marked", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Sections" });
  await expect(nav.getByRole("link")).toHaveText(SECTIONS);
  await expect(page.getByRole("banner")).toContainText("Accountable");
  for (const section of SECTIONS) {
    await nav.getByRole("link", { name: section, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: section })).toBeVisible();
    await expect(nav.getByRole("link", { name: section, exact: true })).toHaveAttribute("aria-current", "page");
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  }
});

test("every address opens directly, and refresh, back and forward work", async ({ page }) => {
  const [deal] = await api<Array<{ id: number; name: string }>>("/deals");
  const [contact] = await api<Array<{ id: number; name: string }>>("/contacts");
  const [organization] = await api<Array<{ id: number; name: string }>>("/organizations");
  const addresses: Array<[string, string]> = [
    ["/", "Dashboard"],
    ["/pipeline", "Pipeline"],
    ["/deals", "Deals"],
    [`/deals/${deal.id}`, deal.name],
    ["/contacts", "Contacts"],
    [`/contacts/${contact.id}`, contact.name],
    ["/organizations", "Organizations"],
    [`/organizations/${organization.id}`, organization.name],
  ];
  for (const [address, heading] of addresses) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  }
  // The last three pages were the contact, Organizations and the organization.
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Organizations" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: contact.name })).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("heading", { level: 1, name: "Organizations" })).toBeVisible();
});

test("an unknown address and a deleted record show Not found with a link home", async ({ page, allowConsole }) => {
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { level: 1, name: "Not found" })).toBeVisible();
  await page.getByRole("link", { name: "Go to the dashboard" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();

  allowConsole(/Failed to load resource: the server responded with a status of 404/);
  const { id } = await api("/organizations", { method: "POST", body: { name: unique("Short-lived Ltd") } });
  await api(`/organizations/${id}`, { method: "DELETE" });
  await page.goto(`/organizations/${id}`);
  await expect(page.getByRole("heading", { level: 1, name: "Not found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute("href", "/");
});

test('the first Tab focuses "Skip to content", which moves focus to the main content', async ({ page }) => {
  await page.goto("/deals");
  await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});
