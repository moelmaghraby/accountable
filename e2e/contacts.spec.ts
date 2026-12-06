import { expect, test } from "./fixtures";
import { api, dialog, expectToast, reseed, rowAction, unique } from "./helpers";

test.beforeAll(() => reseed());

test("add a contact, who starts as a lead", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "New contact" }).click();
  const form = dialog(page, "New contact");
  const name = unique("Imogen Hart");
  await form.getByRole("textbox", { name: /^Name/ }).fill(name);
  await form.getByRole("textbox", { name: "Email" }).fill("imogen@");
  await form.getByRole("button", { name: "Save contact" }).click();
  await expect(form.getByText("Enter an email address like name@company.com")).toBeVisible();
  await form.getByRole("textbox", { name: "Email" }).fill("imogen.hart@example.com");
  await expect(form.getByRole("combobox", { name: /Status/ })).toHaveValue("lead");
  await form.getByRole("button", { name: "Save contact" }).click();
  await expectToast(page, "Contact saved");
  await page.getByRole("searchbox", { name: "Search contacts" }).fill(name);
  await expect(page.getByRole("row", { name: new RegExp(name) })).toContainText("Lead");
});

test("the status filter's counts match, and it combines with search", async ({ page }) => {
  const contacts = await api<Array<{ name: string; status: string }>>("/contacts");
  const count = (status: string) => contacts.filter((c) => c.status === status).length;
  await page.goto("/contacts");
  const filter = page.getByRole("radiogroup", { name: "Show contacts" });
  await expect(filter.getByRole("radio", { name: /All/ })).toHaveText(`All${contacts.length}`);
  await expect(filter.getByRole("radio", { name: /Leads/ })).toHaveText(`Leads${count("lead")}`);
  await expect(filter.getByRole("radio", { name: /Qualified/ })).toHaveText(`Qualified${count("qualified")}`);
  await expect(filter.getByRole("radio", { name: /Customers/ })).toHaveText(`Customers${count("customer")}`);

  await filter.getByRole("radio", { name: /Customers/ }).click();
  await expect(page.getByText(`Showing 1–${count("customer")} of ${count("customer")}`)).toBeVisible();
  const customer = contacts.find((c) => c.status === "customer")!;
  const first = customer.name.split(" ")[0];
  await page.getByRole("searchbox", { name: "Search contacts" }).fill(first);
  const expected = contacts.filter((c) => c.status === "customer" && c.name.toLowerCase().includes(first.toLowerCase()));
  await expect(page.getByText(`Showing 1–${expected.length} of ${expected.length}`)).toBeVisible();
});

test("changing the status in the form writes a timeline entry", async ({ page }) => {
  const { id, name } = await api("/contacts", { method: "POST", body: { name: unique("Theo Marsh") } });
  await page.goto(`/contacts/${id}`);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await page.getByRole("button", { name: "Edit" }).click();
  const form = dialog(page, "Edit contact");
  await form.getByRole("combobox", { name: /Status/ }).selectOption("qualified");
  await form.getByRole("button", { name: "Save contact" }).click();
  await expectToast(page, "Contact saved");
  await expect(page.getByText("Status changed from Lead to Qualified")).toBeVisible();
  await expect(page.locator("main").getByText("Qualified", { exact: true }).first()).toBeVisible();
});

test("a contact's page shows the badge, organization, deals and timeline", async ({ page }) => {
  const contacts = await api<Array<{ id: number }>>("/contacts");
  const detail = await api(`/contacts/${contacts[0].id}`);
  const timeline = await api(`/contacts/${contacts[0].id}/timeline`);
  await page.goto(`/contacts/${detail.id}`);
  await expect(page.getByRole("heading", { level: 1, name: detail.name })).toBeVisible();
  await expect(page.getByRole("link", { name: detail.organization.name })).toHaveAttribute(
    "href",
    `/organizations/${detail.organization.id}`,
  );
  for (const deal of detail.deals) await expect(page.getByRole("link", { name: deal.name }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Timeline" })).toBeVisible();
  await expect(page.getByText(timeline[0].description).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Log activity" })).toBeVisible();
});

test("delete a contact: the dialog counts, and their deals remain with no main contact", async ({ page }) => {
  const contacts = await api<Array<{ id: number; name: string }>>("/contacts");
  const target = contacts[2];
  const impact = await api(`/contacts/${target.id}/delete-impact`);
  const detail = await api(`/contacts/${target.id}`);
  await page.goto(`/contacts?q=${encodeURIComponent(target.name)}`);
  await rowAction(page, target.name, "Delete");
  const confirm = page.getByRole("alertdialog", { name: `Delete ${target.name}?` });
  await expect(confirm).toContainText(`This contact's ${impact.activities} activit`);
  if (impact.deals) await expect(confirm).toContainText("the main contact will be kept, with no main contact.");
  await confirm.getByRole("button", { name: "Delete contact" }).click();
  await expectToast(page, "Contact deleted");
  for (const deal of detail.deals) expect((await api(`/deals/${deal.id}`)).main_contact_id).toBeNull();
});

test("search, sort and the filter survive a reload", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("radio", { name: /Leads/ }).click();
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("a");
  await page.getByRole("columnheader", { name: /Job title/ }).getByRole("button").click();
  await page.getByLabel("Rows per page").selectOption("50");
  await expect(page).toHaveURL(/status=lead.*q=a.*sort=job_title.*size=50/);
  await page.reload();
  await expect(page.getByRole("radio", { name: /Leads/ })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("searchbox", { name: "Search contacts" })).toHaveValue("a");
  await expect(page.getByRole("columnheader", { name: /Job title/ })).toHaveAttribute("aria-sort", "ascending");
  await expect(page.getByLabel("Rows per page")).toHaveValue("50");
});
