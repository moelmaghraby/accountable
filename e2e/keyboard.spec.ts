import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { contrast } from "./colors";
import {
  api,
  expectToast,
  REFUSED_REQUEST,
  reseed,
  SIGN_IN_STATES,
  SIGNED_OUT,
  startInMode,
  unique,
} from "./helpers";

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

/**
 * Runs in the page: whether `node` shows its focus ring, the ring's color, and the color behind
 * the ring, which is its ancestors' backgrounds laid over each other from the nearest opaque one.
 */
function readRing(node: Element) {
  const style = getComputedStyle(node);
  const layers: number[][] = [];
  for (let ancestor = node.parentElement; ancestor; ancestor = ancestor.parentElement) {
    const [r, g, b, alpha = 1] = (getComputedStyle(ancestor).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
    if (alpha > 0) layers.unshift([r, g, b, alpha]);
    if (alpha === 1) break;
  }
  const behind = layers.reduce(
    (under, [r, g, b, alpha]) => [r, g, b].map((channel, i) => channel * alpha + under[i] * (1 - alpha)),
    [255, 255, 255],
  );
  return {
    what: `${node.tagName} ${node.getAttribute("aria-label") ?? node.textContent?.slice(0, 30)}`,
    shown: node.matches(":focus-visible") && style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2,
    ring: style.outlineColor,
    behind: `rgb(${behind.map(Math.round).join(", ")})`,
  };
}

// Axe can't see focus rings, so this checks each one stands out from what's behind it (A11Y-1).
for (const mode of ["light", "dark"] as const) {
  test(`every focused element shows a ring that stands out by 3:1, in ${mode} mode`, async ({ page }) => {
    await startInMode(page, mode);
    const deals = await api<Array<{ id: number }>>("/deals");
    for (const address of ["/", "/deals", `/deals/${deals[0].id}`, "/pipeline"]) {
      await page.goto(address);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.locator("body").focus();
      for (let i = 0; i < 25; i++) {
        await page.keyboard.press("Tab");
        if (await page.evaluate(() => document.activeElement === document.body)) continue;
        const { what, shown, ring, behind } = await page.locator(":focus").evaluate(readRing);
        expect(shown, `no focus ring on ${what} at ${address}`).toBe(true);
        expect(contrast(ring, behind), `${what} at ${address}: ring ${ring} on ${behind}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
}

// The sign-in screen's fields and button, in each of its states (AUTH-2, AUTH-5, RUN-5).
test.describe("the sign-in screen", () => {
  test.use({ storageState: SIGNED_OUT });

  for (const mode of ["light", "dark"] as const) {
    test(`every focused element shows a ring that stands out by 3:1, in each of its states, in ${mode} mode`, async ({ page, allowConsole }) => {
      allowConsole(REFUSED_REQUEST);
      await startInMode(page, mode);
      for (const [state, reach] of SIGN_IN_STATES) {
        await test.step(state, async () => {
          await reach(page);
          const focused = new Set<string>();
          for (let i = 0; i < 6; i++) {
            await page.keyboard.press("Tab");
            if (await page.evaluate(() => document.activeElement === document.body)) continue;
            const { what, shown, ring, behind } = await page.locator(":focus").evaluate(readRing);
            focused.add(await page.locator(":focus").evaluate((node) => node.id || node.textContent));
            expect(shown, `no focus ring on ${what} (${state})`).toBe(true);
            expect(contrast(ring, behind), `${what} (${state}): ring ${ring} on ${behind}`).toBeGreaterThanOrEqual(3);
          }
          expect(focused.size, `the fields and the button take focus (${state})`).toBeGreaterThanOrEqual(3);
        });
      }
    });
  }
});

/** Focus `target` from the keyboard, so it shows its ring, and read the ring. */
async function focusAndReadRing(page: Page, target: Locator) {
  await target.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  return target.evaluate(readRing);
}

// The "+" on each board heading and the x on the stage chip sit inside a solid fill, so their
// ring is drawn on that fill. They're further down the tab order than the test above reaches.
for (const mode of ["light", "dark"] as const) {
  test(`a ring inside a solid fill stands out from the fill by 3:1, in ${mode} mode`, async ({ page }) => {
    await startInMode(page, mode);
    await page.goto("/pipeline");
    const adds = page.getByRole("button", { name: /^Add deal to / });
    await expect(adds).toHaveCount(6);
    for (const target of await adds.all()) {
      const { what, shown, ring, behind } = await focusAndReadRing(page, target);
      expect(shown, `${what} shows its ring`).toBe(true);
      expect(contrast(ring, behind), `${what}: ring ${ring} on ${behind}`).toBeGreaterThanOrEqual(3);
    }

    await page.goto("/deals?stage=won");
    const clear = page.getByRole("button", { name: "Clear the stage filter" });
    const { shown, ring, behind } = await focusAndReadRing(page, clear);
    expect(shown).toBe(true);
    expect(contrast(ring, behind), `stage chip: ring ${ring} on ${behind}`).toBeGreaterThanOrEqual(3);
  });
}
