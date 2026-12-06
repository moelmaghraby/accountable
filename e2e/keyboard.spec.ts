import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { api, expectToast, reseed, unique } from "./helpers";

test.beforeAll(() => reseed());

/** Press Tab until `target` has focus, as a keyboard user would. */
async function tabTo(page: Page, target: Locator, limit = 80) {
  for (let i = 0; i < limit; i++) {
    if (await target.evaluate((node) => node === document.activeElement).catch(() => false)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Tabbed past the end without reaching the target");
}

test("a whole deal, from adding to deleting, without the mouse", async ({ page }) => {
  const [organization] = await api<Array<{ id: number; name: string }>>("/organizations");
  await page.goto("/");
  await tabTo(page, page.getByRole("navigation").getByRole("link", { name: "Deals", exact: true }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();

  await tabTo(page, page.getByRole("button", { name: "New deal" }));
  await page.keyboard.press("Enter");
  const form = page.getByRole("dialog", { name: "New deal" });
  const name = unique("Keyboard-only renewal");
  await page.keyboard.type(name); // the name field has focus
  await page.keyboard.press("Tab"); // the organization picker
  await page.keyboard.press("Enter");
  await page.keyboard.type(organization.name);
  await page.keyboard.press("Enter");
  await expect(form.getByRole("button", { name: /Organization/ })).toContainText(organization.name);
  // Focus goes back to the picker once its list has closed; a Tab before then leaves the list.
  await expect(form.getByRole("button", { name: /Organization/ })).toBeFocused();
  await page.keyboard.press("Tab"); // the main contact picker, with that organization's contacts first
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown"); // past "None" to the first contact
  await page.keyboard.press("Enter");
  await expect(form.getByRole("button", { name: /Main contact/ })).not.toContainText("None");
  await tabTo(page, form.getByRole("textbox", { name: /Value/ }));
  await page.keyboard.type("4,200");
  await page.keyboard.press("Enter");
  await expectToast(page, "Deal saved");

  await tabTo(page, page.getByRole("searchbox", { name: "Search deals" }));
  await page.keyboard.type(name);
  await expect(page.getByRole("row", { name: new RegExp(name) })).toContainText(organization.name);

  await tabTo(page, page.getByRole("button", { name: `Actions for ${name}` }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Edit" })).toBeFocused();
  await page.keyboard.press("Enter");
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await tabTo(page, edit.getByRole("textbox", { name: /Value/ }));
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("5000");
  await page.keyboard.press("Enter");
  await expectToast(page, "Deal saved");
  await expect(page.getByRole("row", { name: new RegExp(name) })).toContainText("$5,000");

  await tabTo(page, page.getByRole("button", { name: `Actions for ${name}` }));
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Delete" })).toBeFocused();
  await page.keyboard.press("Enter");
  const confirm = page.getByRole("alertdialog", { name: `Delete ${name}?` });
  await expect(confirm.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(confirm.getByRole("button", { name: "Delete deal" })).toBeFocused();
  // The button does nothing until the linked records have been counted (DEL-1).
  await expect(confirm).not.toContainText("Checking linked records.");
  await page.keyboard.press("Enter");
  await expectToast(page, "Deal deleted");
  await expect(page.getByText(`No deals match "${name}".`)).toBeVisible();
});

test("a dialog keeps focus inside, and gives it back to its button on close", async ({ page }) => {
  await page.goto("/organizations");
  const opener = page.getByRole("button", { name: "New organization" });
  await tabTo(page, opener);
  await page.keyboard.press("Enter");
  const form = page.getByRole("dialog", { name: "New organization" });
  await expect(form).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await form.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(form).toBeHidden();
  await expect(opener).toBeFocused();
});

test("every focused element shows a visible ring", async ({ page }) => {
  const deals = await api<Array<{ id: number }>>("/deals");
  for (const address of ["/", "/deals", `/deals/${deals[0].id}`, "/pipeline"]) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.locator("body").focus();
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press("Tab");
      const ring = await page.evaluate(() => {
        const node = document.activeElement as HTMLElement | null;
        if (!node || node === document.body) return { ok: true, what: "body" };
        const style = getComputedStyle(node);
        const width = parseFloat(style.outlineWidth);
        return {
          ok: style.outlineStyle !== "none" && width >= 2,
          what: `${node.tagName} ${node.getAttribute("aria-label") ?? node.textContent?.slice(0, 30)}`,
        };
      });
      expect(ring.ok, `no focus ring on ${ring.what} at ${address}`).toBe(true);
    }
  }
});
