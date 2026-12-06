import { expect, test } from "./fixtures";
import { api, dialog, expectToast, money, reseed, unique } from "./helpers";

test.beforeAll(() => reseed());

test("add a deal, then edit it and see both changes after a reload", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "New deal" }).click();
  const form = dialog(page, "New deal");
  const name = unique("Harbor lighting upgrade");
  await form.getByRole("textbox", { name: /^Name/ }).fill(name);
  await form.getByRole("combobox", { name: /Stage/ }).selectOption("proposal");
  await expect(form.getByRole("textbox", { name: /Probability/ })).toHaveValue("50"); // DEAL-4
  await form.getByRole("textbox", { name: /Value/ }).fill("18,250");
  await form.getByRole("button", { name: "Save deal" }).click();
  await expectToast(page, "Deal saved");

  await page.getByRole("searchbox", { name: "Search deals" }).fill(name);
  const row = page.getByRole("row", { name: new RegExp(name) });
  await expect(row).toContainText("Proposal");
  await expect(row).toContainText("$18,250");
  await expect(row).toContainText("50%");

  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const edit = dialog(page, "Edit deal");
  await edit.getByRole("textbox", { name: /Value/ }).fill("20000");
  await edit.getByRole("textbox", { name: /Probability/ }).fill("60");
  await edit.getByRole("button", { name: "Save deal" }).click();
  await expectToast(page, "Deal saved");
  await page.reload();
  await expect(row).toContainText("$20,000");
  await expect(row).toContainText("60%");
});

test("a late deal shows Late in the table and on its page", async ({ page }) => {
  const deals = await api<Array<{ id: number; name: string; is_late: boolean }>>("/deals");
  const late = deals.find((d) => d.is_late)!;
  await page.goto(`/deals?q=${encodeURIComponent(late.name)}`);
  await expect(page.getByRole("row", { name: new RegExp(late.name) }).getByText("Late", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: late.name }).click();
  await expect(page.locator("main").getByText("Late", { exact: true })).toBeVisible();
});

test("a deal's page shows its figures, and its stage control moves it", async ({ page }) => {
  const deals = await api<Array<any>>("/deals");
  const deal = deals.find((d) => d.stage === "qualified" && d.organization_id && d.main_contact_id)!;
  await page.goto(`/deals/${deal.id}`);
  const main = page.locator("main");
  await expect(main.getByRole("heading", { level: 1, name: deal.name })).toBeVisible();
  await expect(main).toContainText(money(deal.value_cents));
  await expect(main).toContainText(money(deal.expected_cents));
  await expect(main).toContainText(`${deal.probability}%`);
  await expect(main.getByRole("link", { name: deal.organization_name })).toBeVisible();
  await expect(main.getByRole("link", { name: deal.main_contact_name })).toBeVisible();

  await main.getByRole("combobox", { name: "Stage" }).click();
  await page.getByRole("option", { name: "Negotiation" }).click();
  await expectToast(page, "Deal moved to Negotiation");
  await expect(main).toContainText("75%");
  await expect(main.getByText("Moved from Qualified to Negotiation")).toBeVisible();

  await page.goto(`/deals?q=${encodeURIComponent(deal.name)}`);
  const row = page.getByRole("row", { name: new RegExp(deal.name) });
  await expect(row).toContainText("Negotiation");
  await expect(row).toContainText("75%");
});

test("a save that fails says so and keeps the old values", async ({ page, allowConsole }) => {
  allowConsole(/Failed to load resource: net::ERR_FAILED/);
  const deals = await api<Array<any>>("/deals");
  const deal = deals.find((d) => d.stage === "proposal")!;
  await page.goto(`/deals/${deal.id}`);
  await page.route(`**/api/deals/${deal.id}`, (route) =>
    route.request().method() === "PATCH" ? route.abort("failed") : route.continue(),
  );
  await page.getByRole("button", { name: "Edit" }).click();
  const form = dialog(page, "Edit deal");
  await form.getByRole("textbox", { name: /Value/ }).fill("999999");
  await form.getByRole("button", { name: "Save deal" }).click();
  await expectToast(page, "Couldn't save the deal. Try again.");
  await expect(form).toBeVisible();
  await page.unroute(`**/api/deals/${deal.id}`);
  await form.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Discard changes" }).click();
  await expect(page.locator("main")).toContainText(money(deal.value_cents));
  await expect(page.locator("main")).not.toContainText("$999,999");
});

test("the Deals table filtered by stage, with a chip that clears it", async ({ page }) => {
  const deals = await api<Array<{ stage: string }>>("/deals");
  const won = deals.filter((d) => d.stage === "won").length;
  await page.goto("/deals?stage=won");
  await expect(page.getByText("Stage: Won")).toBeVisible();
  await expect(page.getByText(`Showing 1–${won} of ${won}`)).toBeVisible();
  const stages = await page.getByRole("row").locator("td:nth-child(4)").allTextContents();
  expect(new Set(stages)).toEqual(new Set(["Won"]));
  await page.getByRole("button", { name: "Clear the stage filter" }).click();
  await expect(page.getByText(`of ${deals.length}`)).toBeVisible();
});

test("a save answered with a 422 shows each message under its field", async ({ page, allowConsole }) => {
  allowConsole(/Failed to load resource: the server responded with a status of 422/);
  await page.goto("/deals");
  await page.route("**/api/deals", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 422,
          contentType: "application/json",
          body: JSON.stringify({ errors: { name: "Use 200 characters or fewer", value_cents: "Enter a value of $0 or more" } }),
        })
      : route.continue(),
  );
  await page.getByRole("button", { name: "New deal" }).click();
  const form = dialog(page, "New deal");
  await form.getByRole("textbox", { name: /^Name/ }).fill("Refused by the server");
  await form.getByRole("textbox", { name: /Value/ }).fill("100");
  await form.getByRole("button", { name: "Save deal" }).click();
  await expect(form.getByText("Use 200 characters or fewer")).toBeVisible();
  await expect(form.getByText("Enter a value of $0 or more")).toBeVisible();
  await expect(form.getByRole("textbox", { name: /^Name/ })).toHaveAttribute("aria-invalid", "true");
  await expect(form.getByRole("textbox", { name: /^Name/ })).toBeFocused(); // the first invalid field
  await expect(form.getByRole("textbox", { name: /Value/ })).toHaveValue("100"); // what was typed is kept
});

test("delete a deal from its page: the dialog counts its activities, then the app goes to Deals", async ({
  page,
  allowConsole,
}) => {
  const deals = await api<Array<{ id: number; name: string; stage: string }>>("/deals");
  const deal = deals.find((d) => d.stage === "won")!;
  const impact = await api(`/deals/${deal.id}/delete-impact`);
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Delete" }).click();
  const confirm = page.getByRole("alertdialog", { name: `Delete ${deal.name}?` });
  await expect(confirm).toContainText(
    `Its ${impact.activities} ${impact.activities === 1 ? "activity" : "activities"}, including stage changes, will be deleted.`,
  );
  await confirm.getByRole("button", { name: "Delete deal" }).click();
  await expectToast(page, "Deal deleted");
  await expect(page).toHaveURL(/\/deals$/);
  allowConsole(/Failed to load resource: the server responded with a status of 404/); // the deleted deal's address
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("heading", { level: 1, name: "Not found" })).toBeVisible();
});
