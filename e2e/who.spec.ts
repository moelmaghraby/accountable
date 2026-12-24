import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { api, dialog, expectToast, MARIA, reseed, SIGNED_OUT, signIn, unique } from "./helpers";

test.beforeAll(() => reseed());

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Today as the app shows a date: "3 Dec 2026". */
function today() {
  const now = new Date();
  return `${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
}

/** The record's details panel: the one holding its name as the page's heading. */
function details(page: Page) {
  return page.locator("section").filter({ has: page.getByRole("heading", { level: 1 }) });
}

/** A timeline or recent activity entry, found by its description. */
function entry(page: Page, region: string, description: string) {
  return page.getByRole("region", { name: region }).getByRole("listitem").filter({ hasText: description });
}

test("what Sam adds shows his name on its page, the timelines and recent activity (WHO-1)", async ({ page }) => {
  const added = `Added by Sam Lee on ${today()}`;

  // An organization, and a contact at it, through the screens.
  const orgName = unique("Larkspur Ceramics");
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  const orgForm = dialog(page, "New organization");
  await orgForm.getByRole("textbox", { name: /^Name/ }).fill(orgName);
  await orgForm.getByRole("button", { name: "Save organization" }).click();
  await expectToast(page, "Organization saved");
  const org = (await api<Array<{ id: number; name: string }>>("/organizations")).find((o) => o.name === orgName)!;
  await page.goto(`/organizations/${org.id}`);
  await expect(details(page).getByText(added, { exact: true })).toBeVisible();
  await expect(details(page)).not.toContainText("Last changed");

  const contactName = unique("Nadia Brook");
  await page.getByRole("button", { name: "New contact" }).click();
  const contactForm = dialog(page, "New contact");
  await contactForm.getByRole("textbox", { name: /^Name/ }).fill(contactName);
  await contactForm.getByRole("button", { name: "Save contact" }).click();
  await expectToast(page, "Contact saved");
  await page.getByRole("link", { name: contactName }).click();
  await expect(page.getByRole("heading", { level: 1, name: contactName })).toBeVisible();
  await expect(details(page).getByText(added, { exact: true })).toBeVisible();
  const contactUrl = page.url();

  // A deal with her as the main contact, and an activity logged on its page.
  const contactId = Number(contactUrl.split("/").pop());
  const deal = await api<{ id: number; name: string }>("/deals", {
    method: "POST",
    body: { name: unique("Kiln order"), organization_id: org.id, main_contact_id: contactId, stage: "qualified", value_cents: 500_000 },
  });
  await page.goto(`/deals/${deal.id}`);
  await expect(details(page).getByText(added, { exact: true })).toBeVisible();
  const description = unique("Talked through the kiln sizes");
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const activityForm = dialog(page, "Log activity");
  await activityForm.getByRole("textbox", { name: /Description/ }).fill(description);
  await activityForm.getByRole("button", { name: "Log activity" }).click();
  await expectToast(page, "Activity logged");
  await expect(entry(page, "Timeline", description)).toContainText("Sam Lee");
  await expect(entry(page, "Timeline", description)).not.toContainText("·"); // the name alone on the deal's own timeline

  // On the contact's timeline, the deal's entry names the deal, then Sam.
  await page.goto(contactUrl);
  await expect(entry(page, "Timeline", description)).toContainText(`${deal.name} · Sam Lee`);

  // And in the dashboard's recent activity, the same (DASH-5).
  await page.goto("/");
  await expect(entry(page, "Recent activity", description)).toContainText(`${deal.name} · Sam Lee`);
});

test("Maria's change and her move on the board show as hers (WHO-1, RULE-17)", async ({ page, browser, baseURL }) => {
  const deal = await api<{ id: number; name: string }>("/deals", {
    method: "POST",
    body: { name: unique("Glaze supply"), stage: "qualified", value_cents: 300_000 },
  });

  // Maria, in her own browser, changes the deal's value and then moves it on the board.
  // Its own storage: a new context would otherwise start with the project's saved session (Sam's).
  const maria = await browser.newContext({ baseURL, storageState: SIGNED_OUT });
  try {
    const mariaPage = await maria.newPage();
    await signIn(mariaPage, MARIA, `/deals/${deal.id}`);
    await mariaPage.getByRole("button", { name: "Edit", exact: true }).click();
    const form = dialog(mariaPage, "Edit deal");
    await form.getByRole("textbox", { name: /Value/ }).fill("4000");
    await form.getByRole("button", { name: "Save deal" }).click();
    await expectToast(mariaPage, "Deal saved");

    await mariaPage.goto("/pipeline");
    await mariaPage.getByRole("button", { name: `Move ${deal.name} to another stage` }).click();
    await mariaPage.getByRole("menu").getByRole("menuitem", { name: "Negotiation" }).click();
    await expect.poll(async () => (await api<{ stage: string }>(`/deals/${deal.id}`)).stage).toBe("negotiation");
  } finally {
    await maria.close();
  }

  // Sam sees who added it and that Maria changed it, and the stage change entry is hers.
  await page.goto(`/deals/${deal.id}`);
  await expect(details(page).getByText(`Added by Sam Lee on ${today()}`, { exact: true })).toBeVisible();
  await expect(details(page).getByText(`Last changed by Maria Lopez on ${today()}`, { exact: true })).toBeVisible();
  await expect(entry(page, "Timeline", "Moved from Qualified to Negotiation")).toContainText("Maria Lopez");
});

test("sample records show when they were added, with no name (WHO-2)", async ({ page }) => {
  // A sample contact with a timeline, nobody named on either.
  type Entry = { description: string; created_by: unknown };
  const contacts = await api<Array<{ id: number; created_by: unknown; updated_by: unknown }>>("/contacts");
  let sample: { id: number } | undefined;
  let timeline: Entry[] = [];
  for (const contact of contacts.filter((c) => c.created_by === null && c.updated_by === null)) {
    timeline = await api<Entry[]>(`/contacts/${contact.id}/timeline`);
    if (timeline.length > 0) {
      sample = contact;
      break;
    }
  }
  if (!sample) throw new Error("No sample contact has a timeline");
  expect(timeline.every((e) => e.created_by === null)).toBe(true);

  await page.goto(`/contacts/${sample.id}`);
  await expect(details(page).getByText(/^Added on \d{1,2} [A-Z][a-z]{2} \d{4}$/)).toBeVisible();
  await expect(details(page)).not.toContainText("Added by");
  await expect(details(page)).not.toContainText("Last changed");
  const entries = page.getByRole("region", { name: "Timeline" }).getByRole("listitem");
  await expect(entries.first()).toContainText(timeline[0].description);
  await expect(page.getByRole("region", { name: "Timeline" })).not.toContainText("·");
  await expect(page.getByRole("region", { name: "Timeline" })).not.toContainText(/Sam Lee|Maria Lopez/);
});
