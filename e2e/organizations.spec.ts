import { expect, test } from "./fixtures";
import { api, dialog, expectToast, money, reseed, rowAction, unique } from "./helpers";

test.beforeAll(() => reseed());

test("add an organization, with validation", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click(); // TABLE-3
  const form = dialog(page, "New organization");
  await expect(form).toBeVisible();
  await expect(form.getByRole("textbox", { name: /^Name/ })).toBeFocused();

  await form.getByRole("button", { name: "Save organization" }).click();
  await expect(form.getByText("Enter a name")).toBeVisible();
  const name = unique("Quillfeather Studio");
  await form.getByRole("textbox", { name: /^Name/ }).fill(name);
  await form.getByRole("textbox", { name: "Website" }).fill("quillfeather");
  await form.getByRole("button", { name: "Save organization" }).click();
  await expect(form.getByText("Enter a web address like company.com")).toBeVisible();
  await form.getByRole("textbox", { name: "Website" }).fill("quillfeather.example");
  await form.getByRole("combobox", { name: "Industry" }).fill("Software");
  await form.getByRole("button", { name: "Save organization" }).click();
  await expectToast(page, "Organization saved"); // APP-3
  await expect(form).toBeHidden();

  await page.getByRole("searchbox", { name: "Search organizations" }).fill(name.slice(0, 14).toUpperCase());
  await expect(page.getByRole("link", { name })).toBeVisible();
});

test("search and sort", async ({ page }) => {
  await page.goto("/organizations");
  const search = page.getByRole("searchbox", { name: "Search organizations" });
  await search.fill("logist");
  await expect(page.getByRole("row")).toHaveCount(3); // heading row + Meridian Freight + Silverline Logistics
  await search.fill("");

  const nameHeading = page.getByRole("columnheader", { name: /Name/ });
  await expect(nameHeading).toHaveAttribute("aria-sort", "ascending");
  const firstName = page.getByRole("row").nth(1).getByRole("cell").first();
  await expect(firstName).toHaveText("Bluefin Software Labs");
  await nameHeading.getByRole("button").click();
  await expect(nameHeading).toHaveAttribute("aria-sort", "descending");
  await expect(firstName).toHaveText("Tallgrass Learning");

  const orgs = await api<Array<{ name: string; open_value_cents: number }>>("/organizations");
  const highest = [...orgs].sort((a, b) => b.open_value_cents - a.open_value_cents)[0];
  const openValue = page.getByRole("columnheader", { name: /Open value/ });
  await openValue.getByRole("button").click();
  await openValue.getByRole("button").click();
  await expect(openValue).toHaveAttribute("aria-sort", "descending");
  await expect(firstName).toHaveText(highest.name);
});

test("edit from the row menu, kept after a reload, and the name opens the page", async ({ page }) => {
  const name = unique("Rowan Supplies");
  await api("/organizations", { method: "POST", body: { name } });
  await page.goto(`/organizations?q=${encodeURIComponent(name)}`);
  await rowAction(page, name, "Edit"); // TABLE-4
  const form = dialog(page, "Edit organization");
  await form.getByRole("combobox", { name: "Industry" }).fill("Logistics");
  await form.getByRole("combobox", { name: "Industry" }).press("Enter");
  await expectToast(page, "Organization saved");
  await page.reload();
  await expect(page.getByRole("row", { name: new RegExp(name) })).toContainText("Logistics");
  await page.getByRole("link", { name }).click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
});

test("an organization's page lists its contacts and deals, with figures that match", async ({ page }) => {
  const orgs = await api<Array<{ id: number; name: string }>>("/organizations");
  const org = orgs.find((o) => o.name === "Brightwater Analytics")!;
  const detail = await api(`/organizations/${org.id}`);
  await page.goto(`/organizations/${org.id}`);
  for (const contact of detail.contacts) {
    await expect(page.getByRole("link", { name: contact.name })).toHaveAttribute("href", `/contacts/${contact.id}`);
  }
  for (const deal of detail.deals) {
    await expect(page.getByRole("link", { name: deal.name })).toHaveAttribute("href", `/deals/${deal.id}`);
  }
  const openValue = detail.deals
    .filter((d: { stage: string }) => !["won", "lost"].includes(d.stage))
    .reduce((sum: number, d: { value_cents: number }) => sum + d.value_cents, 0);
  const won = detail.deals.filter((d: { stage: string }) => d.stage === "won").reduce((s: number, d: { value_cents: number }) => s + d.value_cents, 0);
  await expect(page.getByText(`Open pipeline${money(openValue)}`)).toBeVisible();
  await expect(page.getByText(`Won${money(won)}`)).toBeVisible();

  await page.getByRole("button", { name: "New contact" }).click();
  const form = dialog(page, "New contact");
  await expect(form.getByRole("button", { name: /Organization/ })).toContainText("Brightwater Analytics");
  await form.getByRole("button", { name: "Cancel" }).click();
});

test("delete an organization: the dialog counts, and its contacts and deals are kept", async ({ page }) => {
  const orgs = await api<Array<{ id: number; name: string; contact_count: number }>>("/organizations");
  const org = orgs.find((o) => o.name === "Copperleaf Capital")!;
  const detail = await api(`/organizations/${org.id}`);
  await page.goto("/organizations");
  await rowAction(page, org.name, "Delete");
  const confirm = page.getByRole("alertdialog", { name: `Delete ${org.name}?` });
  const plural = (n: number, one: string) => `${n} ${n === 1 ? one : one + "s"}`;
  await expect(confirm).toContainText(
    `Its ${plural(detail.contacts.length, "contact")} and ${plural(detail.deals.length, "deal")} will be kept, no longer linked to an organization.`,
  );
  await expect(confirm.getByRole("button", { name: "Cancel" })).toBeFocused();
  await confirm.getByRole("button", { name: "Delete organization" }).click();
  await expectToast(page, "Organization deleted");
  await expect(page.getByRole("link", { name: org.name })).toHaveCount(0);

  for (const contact of detail.contacts) {
    expect((await api(`/contacts/${contact.id}`)).organization_id).toBeNull();
  }
  for (const deal of detail.deals) {
    expect((await api(`/deals/${deal.id}`)).organization_id).toBeNull();
  }
});
