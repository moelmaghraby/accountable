// Light and dark mode: the toggle, remembering the choice, no flash on load, and the colors
// that follow the mode (MODE-1 to MODE-3) or stay the same in the Midnight panel (decision 13).
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { api, reseed, signIn, SAM, startInMode } from "./helpers";
import { readStyle } from "./colors";

test.beforeAll(() => reseed());

// The spec's dark values, as the browser reports them.
const DARK = {
  page: "rgb(4, 35, 46)",
  panel: "rgb(0, 0, 0)",
  raised: "rgb(7, 59, 76)",
  ink: "rgb(205, 216, 219)",
  line: "rgb(30, 61, 72)",
  fieldBorder: "rgb(106, 135, 144)",
  overlay: "rgba(7, 59, 76, 0.7)",
  seaGreenMark: "rgb(6, 214, 160)",
};

function modeButton(page: Page) {
  return page.getByRole("banner").getByRole("button", { name: /^(Dark|Light) mode$/ });
}

async function pageColors(page: Page) {
  return {
    page: (await readStyle(page.locator("body"), "background-color"))["background-color"],
    panel: (await readStyle(page.getByRole("banner"), "background-color"))["background-color"],
    ink: (await readStyle(page.locator("body"), "color")).color,
  };
}

test("the button switches the whole page at once, without a reload, keeping focus (MODE-1)", async ({ page }) => {
  await page.goto("/deals");
  await expect(modeButton(page)).toHaveText("Dark mode");
  await page.evaluate(() => ((window as unknown as { sameDocument: boolean }).sameDocument = true));

  await modeButton(page).click();
  expect(await pageColors(page)).toEqual({ page: DARK.page, panel: DARK.panel, ink: DARK.ink });
  await expect(modeButton(page)).toHaveText("Light mode");
  await expect(modeButton(page)).toBeFocused();
  expect(await page.evaluate(() => (window as unknown as { sameDocument?: boolean }).sameDocument)).toBe(true);

  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-mode", "light");
  await expect(modeButton(page)).toHaveText("Dark mode");
  await expect(modeButton(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
  await expect(modeButton(page)).toBeFocused();
});

test('the button is on "Not found" too', async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await modeButton(page).click();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
});

test("the choice is remembered after a reload, in this browser only (MODE-2)", async ({ page, browser, baseURL }) => {
  await page.goto("/pipeline");
  await modeButton(page).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
  await expect(modeButton(page)).toHaveText("Light mode");
  expect(await page.evaluate(() => localStorage.getItem("accountable-mode"))).toBe("dark");
  expect((await pageColors(page)).page).toBe(DARK.page);

  await modeButton(page).click();
  await page.reload();
  await expect(modeButton(page)).toHaveText("Dark mode");
  await expect(page.locator("html")).not.toHaveAttribute("data-mode", "dark");

  await modeButton(page).click(); // dark again, then a new browser starts light
  const other = await browser.newContext({ baseURL });
  const otherPage = await other.newPage();
  await otherPage.goto("/pipeline");
  await expect(modeButton(otherPage)).toHaveText("Dark mode");
  await other.close();
});

test("a missing or unknown saved value loads in light mode", async ({ page }) => {
  await page.goto("/");
  await expect(modeButton(page)).toHaveText("Dark mode");

  await page.addInitScript(() => localStorage.setItem("accountable-mode", "blue"));
  await page.reload();
  await expect(modeButton(page)).toHaveText("Dark mode");
  expect((await pageColors(page)).page).toBe("rgb(240, 244, 245)");
});

test("a saved dark mode applies before any app code or styles load", async ({ page, allowConsole }) => {
  allowConsole(/Failed to load resource/);
  await startInMode(page, "dark");
  await page.route(/\/src\/main\.tsx/, (route) => route.abort());
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-mode", "dark");
  expect(await html.evaluate((element) => getComputedStyle(element).colorScheme)).toBe("dark");
  await expect(page.getByRole("banner")).toHaveCount(0); // the app really didn't load
});

test("with storage blocked, the button still switches the mode", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Storage is blocked", "SecurityError");
    };
  });
  // With storage blocked, the saved session can't be read, so sign in for this visit.
  await signIn(page, SAM, "/deals");
  await modeButton(page).click();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
  await expect(modeButton(page)).toHaveText("Light mode");
});

test("switching keeps the search, the page and the scroll position", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("searchbox").fill("e");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText(/^Page 2 of/)).toBeVisible();
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const before = { url: page.url(), scroll: await page.evaluate(() => window.scrollY) };

  // dispatchEvent presses the button without scrolling to it first, as a click would.
  await modeButton(page).dispatchEvent("click");
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
  expect(page.url()).toBe(before.url);
  expect(await page.evaluate(() => window.scrollY)).toBe(before.scroll);
  await expect(page.getByRole("searchbox")).toHaveValue("e");
  await expect(page.getByText(/^Page 2 of/)).toBeVisible();
});

test("in dark mode tables, cards, forms, menus, dialogs, messages, badges and charts follow (MODE-3)", async ({ page }) => {
  await startInMode(page, "dark");
  const [first] = await api<Array<{ name: string }>>("/deals");
  await page.goto("/deals");
  const table = page.getByRole("table");
  await expect(table.getByRole("row").nth(1)).toBeVisible();
  expect(await readStyle(page.locator("section", { has: table }), "background-color")).toEqual({ "background-color": DARK.panel });
  expect(await readStyle(table.getByRole("cell").first(), "color", "border-bottom-color")).toEqual({ color: DARK.ink, "border-bottom-color": DARK.line });
  expect(await readStyle(page.getByRole("searchbox"), "background-color", "border-top-color")).toEqual({ "background-color": DARK.panel, "border-top-color": DARK.fieldBorder });
  const badge = table.getByText("Won", { exact: true }).first();
  expect(await readStyle(badge, "background-color", "color")).toEqual({ "background-color": "rgb(33, 35, 35)", color: DARK.ink });

  await page.getByRole("button", { name: `Actions for ${first.name}` }).click();
  expect(await readStyle(page.getByRole("menu"), "background-color", "color")).toEqual({ "background-color": DARK.raised, color: DARK.ink });
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "New deal" }).click();
  const dialog = page.getByRole("dialog", { name: "New deal" });
  expect(await readStyle(dialog, "background-color")).toEqual({ "background-color": DARK.panel });
  expect(await readStyle(dialog.locator("xpath=preceding-sibling::*[1]"), "background-color")).toEqual({ "background-color": DARK.overlay });
  await dialog.getByRole("button", { name: "Organization" }).click();
  expect(await readStyle(page.getByRole("dialog").getByRole("listbox").locator("xpath=ancestor::*[@data-radix-popper-content-wrapper]/*"), "background-color")).toEqual({ "background-color": DARK.raised });
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  await page.goto("/pipeline");
  const card = page.locator("[data-deal-id]").first();
  expect(await readStyle(card, "background-color", "color")).toEqual({ "background-color": DARK.panel, color: DARK.ink });

  await page.goto("/");
  const dealsPanel = page.getByRole("region", { name: "Deals won by month" });
  const dealsWon = page.getByRole("application", { name: "Deals won by month" });
  await dealsWon.locator(".recharts-bar-rectangle").first().waitFor();
  expect(await readStyle(dealsWon.locator(".recharts-bar-rectangle path").first(), "fill")).toEqual({ fill: DARK.seaGreenMark });
  expect(await readStyle(dealsWon.locator(".recharts-cartesian-grid-horizontal line").first(), "stroke")).toEqual({ stroke: DARK.line });
  await dealsWon.focus();
  const tooltip = dealsPanel.locator(".recharts-tooltip-wrapper > div");
  await expect(tooltip).toBeVisible();
  expect(await readStyle(tooltip, "background-color", "color")).toEqual({ "background-color": DARK.raised, color: DARK.ink });

  await page.getByRole("region", { name: "Follow-ups" }).getByRole("checkbox").first().click();
  const toast = page.locator("[data-sonner-toast]").first();
  await expect(toast).toBeVisible();
  expect(await readStyle(toast, "background-color", "color", "border-top-color")).toEqual({
    "background-color": DARK.panel,
    color: DARK.ink,
    "border-top-color": DARK.line,
  });
});

/** The colors of the Midnight panels and everything in them. */
async function midnightColors(page: Page) {
  await page.goto("/pipeline");
  const pipelinePanel = page.locator("section.midnight");
  const pipeline = {
    panel: await readStyle(pipelinePanel, "background-color", "color"),
    title: await readStyle(pipelinePanel.getByRole("heading", { level: 1 }), "color"),
    tile: await readStyle(pipelinePanel.locator("dl > div").first(), "background-color"),
  };

  await page.goto("/");
  const panel = page.locator("section.midnight");
  const revenue = page.getByRole("application", { name: "Revenue won by month" });
  await revenue.locator(".recharts-line-dots circle").first().waitFor();
  await revenue.focus();
  const tooltip = page.getByRole("region", { name: "Revenue won" }).locator(".recharts-tooltip-wrapper > div");
  await expect(tooltip).toBeVisible();
  return {
    pipeline,
    panel: await readStyle(panel, "background-color", "color"),
    title: await readStyle(panel.getByRole("heading", { level: 1 }), "color"),
    tile: await readStyle(panel.locator("dl > div").first(), "background-color"),
    figure: await readStyle(panel.locator("dl dd").first(), "color"),
    line: await readStyle(revenue.locator(".recharts-line-curve"), "stroke"),
    grid: await readStyle(revenue.locator(".recharts-cartesian-grid-horizontal line").first(), "stroke"),
    axis: await readStyle(revenue.locator(".recharts-yAxis-tick-labels text").first(), "fill"),
    point: await readStyle(revenue.locator(".recharts-line-dots circle").first(), "fill", "stroke"),
    tooltip: await readStyle(tooltip, "background-color", "color"),
    tooltipMuted: await readStyle(tooltip.locator("p").first(), "color"),
  };
}

test("the Midnight panels look the same in dark mode as in light mode (decision 13)", async ({ page }) => {
  const light = await midnightColors(page);
  expect(light.panel).toEqual({ "background-color": "rgb(7, 59, 76)", color: "rgb(255, 255, 255)" });
  expect(light.tooltip).toEqual({ "background-color": "rgb(255, 255, 255)", color: "rgb(7, 59, 76)" });

  await modeButton(page).click();
  expect(await midnightColors(page)).toEqual(light);
});

test("charts redraw in the new colors without a reload", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("application", { name: "Deals won by month" }).locator(".recharts-bar-rectangle path").first();
  await expect(bar).toHaveCSS("fill", "rgb(4, 159, 119)");
  await modeButton(page).click();
  await expect(bar).toHaveCSS("fill", DARK.seaGreenMark);
  await modeButton(page).click();
  await expect(bar).toHaveCSS("fill", "rgb(4, 159, 119)");
});
