import { expect, test } from "./fixtures";
import {
  api,
  card,
  column,
  columnIds,
  dialog,
  dragCard,
  expectToast,
  expected,
  isoDay,
  money,
  reseed,
  shortDate,
  unique,
} from "./helpers";

// Tall enough that a column's cards fit without scrolling, so the pointer can reach them all.
test.use({ viewport: { width: 1440, height: 1400 } });
test.beforeEach(() => reseed());

const OPEN = ["new", "qualified", "proposal", "negotiation"];

async function board() {
  return api<{ totals: any; columns: Array<{ stage: string; cards: any[] } & Record<string, any>> }>("/pipeline");
}

function tile(page: import("@playwright/test").Page, label: string) {
  return page.locator("dl > div", { hasText: label }).locator("dd");
}

test("drag from Qualified to Proposal: totals change before the save returns", async ({ page }) => {
  const before = await board();
  const qualified = before.columns.find((c) => c.stage === "qualified")!;
  const proposal = before.columns.find((c) => c.stage === "proposal")!;
  const deal = qualified.cards[0];

  await page.goto("/pipeline");
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/deals/*/move", async (route) => {
    await held;
    await route.continue();
  });

  await dragCard(page, card(page, deal.id), column(page, "Proposal"), "top");

  // While the request is held open, the board already shows the move (PIPE-2).
  const moved = { ...deal, probability: 50 };
  const newQualified = qualified.cards.filter((c) => c.id !== deal.id);
  const newProposal = [moved, ...proposal.cards];
  await expect(column(page, "Proposal").getByLabel(`${newProposal.length} deals`)).toBeVisible();
  await expect(column(page, "Proposal")).toContainText(`Expected ${money(expected(newProposal))}`);
  await expect(column(page, "Qualified").getByLabel(`${newQualified.length} deals`)).toBeVisible();
  await expect(column(page, "Qualified")).toContainText(`Expected ${money(expected(newQualified))}`);
  const openCards = before.columns
    .filter((c) => OPEN.includes(c.stage))
    .flatMap((c) => c.cards)
    .map((c) => (c.id === deal.id ? moved : c));
  await expect(tile(page, "Expected revenue")).toHaveText(money(expected(openCards)));
  await expect(card(page, deal.id)).toContainText("50%");

  const response = page.waitForResponse("**/api/deals/*/move");
  release();
  expect((await response).ok()).toBe(true);
  await page.unroute("**/api/deals/*/move");

  await page.goto(`/deals?q=${encodeURIComponent(deal.name)}`);
  const row = page.getByRole("row", { name: new RegExp(deal.name) });
  await expect(row).toContainText("Proposal");
  await expect(row).toContainText("50%");
});

test("drag from the bottom to the middle of its own column, and it stays there after a reload", async ({ page }) => {
  await page.goto("/pipeline");
  const ids = await columnIds(page, "New");
  const last = ids[ids.length - 1];
  await dragCard(page, card(page, last), card(page, ids[2]), "top");
  await expect.poll(() => columnIds(page, "New")).toEqual([...ids.slice(0, 2), last, ...ids.slice(2, -1)]);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect.poll(() => columnIds(page, "New")).toEqual([...ids.slice(0, 2), last, ...ids.slice(2, -1)]);
});

test("drag to an empty column", async ({ page }) => {
  // Empty the Lost column first.
  const before = await board();
  for (const lost of before.columns.find((c) => c.stage === "lost")!.cards) {
    await api(`/deals/${lost.id}/move`, { method: "POST", body: { stage: "new", position: 0 } });
  }
  await page.goto("/pipeline");
  await expect(column(page, "Lost")).toContainText("No deals lost in the last 90 days.");
  const [dealId] = await columnIds(page, "Proposal");
  await dragCard(page, card(page, dealId), column(page, "Lost"));
  await expect.poll(() => columnIds(page, "Lost")).toEqual([dealId]);
  await expect(card(page, dealId)).toContainText("0%");
  await page.waitForLoadState("networkidle");
  const saved = await api(`/deals/${dealId}`);
  expect(saved.stage).toBe("lost");
  expect(saved.close_date).toBe(isoDay(0));
});

test("drag a deal to Won, then back to Negotiation", async ({ page }) => {
  const before = await board();
  const contacts = await api<Array<{ id: number; status: string }>>("/contacts");
  const notCustomer = new Set(contacts.filter((c) => c.status !== "customer").map((c) => c.id));
  const deal = before.columns.find((c) => c.stage === "negotiation")!.cards.find((c) => notCustomer.has(c.main_contact_id))!;
  const contact = contacts.find((c) => c.id === deal.main_contact_id)!;
  const wonBefore = (await api("/dashboard")).headline.won_this_month_cents;
  const wonFigure = page.locator("dl > div", { hasText: "Revenue won this month" }).locator("dd").first();

  await page.goto("/pipeline");
  await dragCard(page, card(page, deal.id), column(page, "Won"), "top");
  await expect.poll(() => columnIds(page, "Won")).toContain(deal.id);
  await expect(card(page, deal.id)).toContainText("100%");
  await expect(card(page, deal.id)).toContainText(shortDate(isoDay(0))); // RULE-3: closed today
  await page.waitForLoadState("networkidle");

  // RULE-6: the main contact becomes a customer, with a timeline entry.
  await page.goto(`/contacts/${contact.id}`);
  await expect(page.locator("main").getByText("Customer", { exact: true }).first()).toBeVisible();
  const label = contact.status === "lead" ? "Lead" : "Qualified";
  await expect(page.getByText(`Status changed from ${label} to Customer`)).toBeVisible();
  await page.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(wonFigure).toHaveText(money(wonBefore + deal.value_cents));

  // RULE-4: reopening takes the usual probability and keeps the close date.
  await page.goto("/pipeline");
  await dragCard(page, card(page, deal.id), column(page, "Negotiation"), "top");
  await expect.poll(() => columnIds(page, "Negotiation")).toContain(deal.id);
  await expect(card(page, deal.id)).toContainText("75%");
  await expect(card(page, deal.id)).toContainText(shortDate(isoDay(0)));
  await expect(card(page, deal.id).getByText("Late")).toHaveCount(0); // today hasn't passed
  await page.waitForLoadState("networkidle");
  const saved = await api(`/deals/${deal.id}`);
  expect(saved).toMatchObject({ stage: "negotiation", probability: 75, close_date: isoDay(0), closed_at: null });
});

test("a deal reopened with a past close date shows Late", async ({ page }) => {
  const won = (await board()).columns.find((c) => c.stage === "won")!.cards.find((c) => c.close_date < isoDay(0))!;
  await page.goto("/pipeline");
  await dragCard(page, card(page, won.id), column(page, "Negotiation"), "top");
  await expect(card(page, won.id).getByText("Late")).toBeVisible();
  await page.waitForLoadState("networkidle");
});

test('"+" on Proposal opens the form with Proposal chosen, and the new deal is at the top', async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add deal to Proposal" }).click();
  const form = dialog(page, "New deal");
  await expect(form.getByRole("combobox", { name: /Stage/ })).toHaveValue("proposal");
  await expect(form.getByRole("textbox", { name: /Probability/ })).toHaveValue("50");
  const name = unique("Dockside scanner refresh");
  await form.getByRole("textbox", { name: /^Name/ }).fill(name);
  await form.getByRole("textbox", { name: /Value/ }).fill("9,800");
  await form.getByRole("button", { name: "Save deal" }).click();
  await expectToast(page, "Deal saved");
  await expect(column(page, "Proposal").locator("[data-deal-id]").first()).toContainText(name);
});

test("the Won column's note links to Deals filtered to Won", async ({ page }) => {
  await page.goto("/pipeline");
  await column(page, "Won").getByRole("link", { name: "Deals", exact: true }).click();
  await expect(page).toHaveURL(/\/deals\?stage=won$/);
  await expect(page.getByText("Stage: Won")).toBeVisible();
});

test("when the server refuses a move, the card goes back and a message says so", async ({ page, allowConsole }) => {
  allowConsole(/Failed to load resource: the server responded with a status of 500/);
  await page.goto("/pipeline");
  const ids = await columnIds(page, "Qualified");
  const deal = await api(`/deals/${ids[0]}`);
  await page.route("**/api/deals/*/move", (route) =>
    route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ detail: "No" }) }),
  );
  await dragCard(page, card(page, deal.id), column(page, "Proposal"), "top");
  await expectToast(page, `Couldn't move ${deal.name}. Try again.`);
  await expect.poll(() => columnIds(page, "Qualified")).toEqual(ids);
  await expect(card(page, deal.id)).toContainText("25%");
});
