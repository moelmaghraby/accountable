import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { api, dialog, expectToast, isoDay, reseed, shortDate, unique } from "./helpers";

test.beforeAll(() => reseed());

/** An open deal with a main contact, from the sample data. */
async function openDealWithContact() {
  const deals = await api<Array<any>>("/deals");
  return deals.find((d) => d.stage === "proposal" && d.main_contact_id)!;
}

function timelineEntries(page: Page) {
  return page.getByRole("region", { name: "Timeline" }).getByRole("listitem");
}

function followUps(page: Page, group: "Overdue" | "Next 7 days") {
  return page.getByRole("list", { name: new RegExp(`^${group}`) });
}

async function logActivity(page: Page, description: string, followUp: string, kind = "Call") {
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const form = dialog(page, "Log activity");
  await form.getByRole("radio", { name: kind }).click();
  await form.getByRole("textbox", { name: /Description/ }).fill(description);
  await form.getByLabel("Follow-up date").fill(followUp);
  await form.getByRole("button", { name: "Log activity" }).click();
  await expectToast(page, "Activity logged");
  await expect(form).toBeHidden();
}

test("log a call with a follow-up on a deal: on both timelines and under Next 7 days", async ({ page }) => {
  const deal = await openDealWithContact();
  await page.goto(`/deals/${deal.id}`);

  // ACT-1: the form opens with the time set to now.
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const form = dialog(page, "Log activity");
  const when = await form.getByLabel(/When it happened/).inputValue();
  expect(Math.abs(new Date(when).getTime() - Date.now())).toBeLessThan(2 * 60_000);
  await expect(form.getByRole("radio", { name: "Note" })).toBeChecked();
  await expect(form.getByRole("radio")).toHaveText(["Note", "Call", "Email"]);
  await form.getByRole("button", { name: "Cancel" }).click();

  const description = unique("Called about the revised quote");
  await logActivity(page, description, isoDay(3));
  await expect(timelineEntries(page).first()).toContainText(description);
  await expect(timelineEntries(page).first()).toContainText(`Follow up ${shortDate(isoDay(3))}`);

  await page.goto(`/contacts/${deal.main_contact_id}`);
  const first = timelineEntries(page).first();
  await expect(first).toContainText(description);
  await expect(first.getByRole("link", { name: deal.name })).toBeVisible(); // names the deal (ACT-2)

  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  const upcoming = followUps(page, "Next 7 days");
  await expect(upcoming.getByRole("listitem").filter({ hasText: description })).toContainText(shortDate(isoDay(3)));
  await expect(upcoming.getByRole("link", { name: deal.name }).first()).toBeVisible();
});

test("a follow-up dated yesterday shows under Overdue", async ({ page }) => {
  const contacts = await api<Array<{ id: number }>>("/contacts");
  await page.goto(`/contacts/${contacts[5].id}`);
  const description = unique("Waiting on the signed order form");
  await logActivity(page, description, isoDay(-1), "Email");
  await page.goto("/");
  await expect(followUps(page, "Overdue").getByRole("listitem").filter({ hasText: description })).toBeVisible();
  await expect(followUps(page, "Next 7 days").getByText(description)).toHaveCount(0);
});

test("tick Done on the dashboard, see it ticked on the timeline, untick it there", async ({ page }) => {
  const deal = await openDealWithContact();
  const description = unique("Send the security questionnaire");
  await api("/activities", {
    method: "POST",
    body: { kind: "note", description, deal_id: deal.id, follow_up_date: isoDay(2) },
  });

  await page.goto("/");
  const upcoming = followUps(page, "Next 7 days");
  await upcoming.getByRole("checkbox", { name: `Done: ${description}` }).click();
  await expectToast(page, "Follow-up marked done");
  await expect(page.getByRole("region", { name: "Follow-ups" }).getByText(description)).toHaveCount(0); // ACT-4: off the list

  await page.goto(`/deals/${deal.id}`);
  const entry = timelineEntries(page).filter({ hasText: description });
  const done = entry.getByRole("checkbox", { name: "Done" });
  await expect(done).toBeChecked();
  await done.click();
  await expectToast(page, "Follow-up marked not done");
  await expect(done).not.toBeChecked();

  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(upcoming.getByRole("listitem").filter({ hasText: description })).toBeVisible(); // back on the list
});

test("edit a user activity; deleting asks first; system entries have no actions", async ({ page }) => {
  const deal = await openDealWithContact();
  const description = unique("Left a voicemail");
  await api("/activities", { method: "POST", body: { kind: "call", description, deal_id: deal.id } });
  await page.goto(`/deals/${deal.id}`);

  const entry = timelineEntries(page).filter({ hasText: description });
  await entry.getByRole("button", { name: /^Actions for call from/ }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const form = dialog(page, "Edit activity");
  const edited = `${description}, will call back Friday`;
  await form.getByRole("textbox", { name: /Description/ }).fill(edited);
  await form.getByRole("button", { name: "Save activity" }).click();
  await expectToast(page, "Activity saved");
  const editedEntry = timelineEntries(page).filter({ hasText: edited });
  await expect(editedEntry).toBeVisible();

  // ACT-3: Cancel keeps it.
  await editedEntry.getByRole("button", { name: /^Actions for call from/ }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const confirm = page.getByRole("alertdialog", { name: /^Delete this call from / });
  await expect(confirm.getByRole("button", { name: "Cancel" })).toBeFocused();
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(editedEntry).toBeVisible();

  // Delete removes it.
  await editedEntry.getByRole("button", { name: /^Actions for call from/ }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await confirm.getByRole("button", { name: "Delete activity" }).click();
  await expectToast(page, "Activity deleted");
  await expect(timelineEntries(page).filter({ hasText: edited })).toHaveCount(0);

  // The deal's "Moved from" entries were made by Accountable and have no actions.
  const system = timelineEntries(page).filter({ hasText: /^.*Moved from/ }).first();
  await expect(system).toBeVisible();
  await expect(system.getByRole("button")).toHaveCount(0);
});
