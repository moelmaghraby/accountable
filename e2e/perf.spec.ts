import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { API, card, column, columnIds, reseed } from "./helpers";

// Runs last (its own project in playwright.config.ts), on the large data set (PERF-1).
test.use({ viewport: { width: 1440, height: 1400 } });
test.beforeAll(() => reseed(true));
test.afterAll(() => reseed());

/** Milliseconds from an event in the page to the first change it causes under `root`. */
async function timeInPage(page: Page, root: string, event: "keydown" | "click" | "pointerup") {
  await page.evaluate(
    ({ root, event }) => {
      const w = window as unknown as { start?: number; took?: number };
      w.start = undefined;
      w.took = undefined;
      document.addEventListener(event, () => (w.start ??= performance.now()), { capture: true, once: true });
      const observer = new MutationObserver(() => {
        if (w.start !== undefined && w.took === undefined) {
          w.took = performance.now() - w.start;
          observer.disconnect();
        }
      });
      observer.observe(document.querySelector(root)!, { childList: true, subtree: true, characterData: true });
    },
    { root, event },
  );
}

async function took(page: Page) {
  await expect.poll(() => page.evaluate(() => (window as unknown as { took?: number }).took)).toBeDefined();
  return page.evaluate(() => (window as unknown as { took: number }).took);
}

test("each section opens in under 1 second", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("dl > div").first()).toBeVisible(); // warm up the page's code
  const sections: Array<[string, string]> = [
    ["Dashboard", "dl > div"],
    ["Pipeline", "[data-deal-id]"],
    ["Deals", "tbody tr"],
    ["Contacts", "tbody tr"],
    ["Organizations", "tbody tr"],
  ];
  for (const [section, ready] of sections) {
    const start = Date.now();
    await page.getByRole("navigation").getByRole("link", { name: section, exact: true }).click();
    await page.locator(ready).first().waitFor();
    const ms = Date.now() - start;
    console.log(`${section} opened in ${ms} ms`);
    expect(ms, section).toBeLessThan(1000);
  }
});

test("a table search keystroke and a sort click each update the rows in under 100 ms", async ({ page }) => {
  await page.goto("/deals");
  await page.locator("tbody tr").first().waitFor();
  const search = page.getByRole("searchbox", { name: "Search deals" });
  await search.focus();
  for (const key of ["r", "e", "n"]) {
    await timeInPage(page, "main", "keydown");
    await page.keyboard.press(key);
    const ms = await took(page);
    console.log(`search "${key}" took ${ms.toFixed(1)} ms`);
    expect(ms).toBeLessThan(100);
  }
  await search.fill("");
  for (const heading of ["Value", "Name", "Organization"]) {
    await timeInPage(page, "main", "click");
    await page.getByRole("columnheader", { name: new RegExp(heading) }).getByRole("button").click();
    const ms = await took(page);
    console.log(`sort by ${heading} took ${ms.toFixed(1)} ms`);
    expect(ms).toBeLessThan(100);
  }
});

test("a dropped card shows in its new column, with its totals, at once", async ({ page }) => {
  await page.goto("/pipeline");
  for (let i = 0; i < 5; i++) {
    const [dealId] = await columnIds(page, "New");
    const target = column(page, "Qualified");
    const countBefore = await target.locator("h2 [aria-label]").getAttribute("aria-label");
    const from = (await card(page, dealId).boundingBox())!;
    const to = (await target.boundingBox())!;
    await page.mouse.move(from.x + 40, from.y + 20);
    await page.mouse.down();
    await page.mouse.move(from.x + 50, from.y + 30, { steps: 3 });
    await page.mouse.move(to.x + to.width / 2, to.y + 140, { steps: 10 });
    await timeInPage(page, "main", "pointerup");
    await page.mouse.up();
    const ms = await took(page);
    await expect(target.locator(`[data-deal-id="${dealId}"]`)).toBeVisible();
    await expect(target.locator("h2 [aria-label]")).not.toHaveAttribute("aria-label", countBefore!);
    console.log(`drop ${i + 1} settled in ${ms.toFixed(1)} ms`);
    expect(ms).toBeLessThan(100);
  }
  await page.waitForLoadState("networkidle");
});

test("GET /api/dashboard answers in under 500 ms", async () => {
  await fetch(`${API}/dashboard`); // warm up
  for (let i = 0; i < 3; i++) {
    const start = performance.now();
    const response = await fetch(`${API}/dashboard`);
    await response.json();
    const ms = performance.now() - start;
    console.log(`dashboard answered in ${ms.toFixed(1)} ms`);
    expect(ms).toBeLessThan(500);
  }
});
