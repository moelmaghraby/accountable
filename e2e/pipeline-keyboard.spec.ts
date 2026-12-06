import { expect, test } from "./fixtures";
import { api, card, column, columnIds, liveRegion, reseed } from "./helpers";

test.use({ viewport: { width: 1440, height: 1400 } });
test.beforeEach(() => reseed());

function link(page: import("@playwright/test").Page, dealId: number) {
  return card(page, dealId).getByRole("link");
}

test("Space, arrows and Space move a card between and within columns, with each step announced", async ({ page }) => {
  await page.goto("/pipeline");
  const [dealId] = await columnIds(page, "Qualified");
  const { name } = await api(`/deals/${dealId}`);
  const negotiationBefore = await columnIds(page, "Negotiation");

  await link(page, dealId).focus();
  await page.keyboard.press("Space");
  await expect(liveRegion(page)).toHaveText(`Picked up ${name}.`);
  await page.keyboard.press("ArrowRight");
  await expect(liveRegion(page)).toContainText(`${name} is over Proposal`);
  await page.keyboard.press("ArrowRight");
  await expect(liveRegion(page)).toContainText(`${name} is over Negotiation, position 1 of ${negotiationBefore.length + 1}.`);
  await page.keyboard.press("ArrowDown");
  await expect(liveRegion(page)).toHaveText(`${name} is over Negotiation, position 2 of ${negotiationBefore.length + 1}.`);
  await page.keyboard.press("Space");
  await expect(liveRegion(page)).toHaveText(`${name} was dropped in Negotiation, position 2 of ${negotiationBefore.length + 1}.`);

  const expectedOrder = [negotiationBefore[0], dealId, ...negotiationBefore.slice(1)];
  await expect.poll(() => columnIds(page, "Negotiation")).toEqual(expectedOrder);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect.poll(() => columnIds(page, "Negotiation")).toEqual(expectedOrder);
  await expect(card(page, dealId)).toContainText("75%");
});

test("Escape during a move puts the card back", async ({ page }) => {
  await page.goto("/pipeline");
  const ids = await columnIds(page, "Qualified");
  const { name } = await api(`/deals/${ids[1]}`);
  await link(page, ids[1]).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await expect(liveRegion(page)).toContainText("is over Proposal");
  await page.keyboard.press("Escape");
  await expect(liveRegion(page)).toHaveText(`Moving ${name} was cancelled. It's back in Qualified.`);
  await expect.poll(() => columnIds(page, "Qualified")).toEqual(ids);
  await expect(link(page, ids[1])).toBeFocused();
});

test("the Move to menu, opened with Enter, moves a card to Won", async ({ page }) => {
  await page.goto("/pipeline");
  const [dealId] = await columnIds(page, "Qualified");
  const { name } = await api(`/deals/${dealId}`);
  await link(page, dealId).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: `Move ${name} to another stage` })).toBeFocused();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem")).toHaveText(["New", "Proposal", "Negotiation", "Won", "Lost"]);
  await menu.getByRole("menuitem", { name: "Won" }).focus();
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await columnIds(page, "Won"))[0]).toBe(dealId);
  await expect(card(page, dealId)).toContainText("100%");
  await expect(link(page, dealId)).toBeFocused();
  await expect(page.getByText(`${name} moved to the top of Won.`)).toBeAttached();
  await page.waitForLoadState("networkidle");
  expect((await api(`/deals/${dealId}`)).stage).toBe("won");
});

test("Enter on a card opens the deal", async ({ page }) => {
  await page.goto("/pipeline");
  const [dealId] = await columnIds(page, "New");
  await link(page, dealId).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/deals/${dealId}$`));
});
