// The light-mode baseline (MODE-4). Every expected value below was read from the app as it
// was before dark mode was added, so light mode must still draw exactly these colors.
import { expect, test } from "./fixtures";
import { api, column, reseed, STAGE_LABELS } from "./helpers";
import { firstDoneFollowUpDeal, readStyle } from "./colors";

test.beforeAll(() => reseed());

const RECORDED: Record<string, unknown> = {
  "page": { "background-color": "rgb(240, 244, 245)", "color": "rgb(7, 59, 76)" },
  "top bar": { "background-color": "rgb(255, 255, 255)", "color": "rgb(7, 59, 76)", "box-shadow": "rgba(7, 59, 76, 0.06) 0px 1px 2px 0px, rgba(7, 59, 76, 0.06) 0px 4px 16px 0px" },
  "section track": { "background-color": "rgb(240, 244, 245)" },
  "current section": { "background-color": "rgb(7, 59, 76)", "color": "rgb(255, 255, 255)" },
  "other section": { "background-color": "rgba(0, 0, 0, 0)", "color": "rgb(82, 112, 122)" },
  "h1": { "color": "rgb(7, 59, 76)" },
  "muted text": { "color": "rgb(82, 112, 122)" },
  "table panel": { "background-color": "rgb(255, 255, 255)", "color": "rgb(7, 59, 76)", "box-shadow": "rgba(7, 59, 76, 0.06) 0px 1px 2px 0px, rgba(7, 59, 76, 0.06) 0px 4px 16px 0px" },
  "table header": { "color": "rgb(82, 112, 122)", "border-bottom-color": "rgb(220, 229, 232)" },
  "table cell": { "color": "rgb(7, 59, 76)", "border-bottom-color": "rgb(220, 229, 232)" },
  "search input": { "background-color": "rgb(255, 255, 255)", "color": "rgb(7, 59, 76)", "border-top-color": "rgb(143, 164, 171)" },
  "primary button": { "background-color": "rgb(6, 214, 160)", "color": "rgb(7, 59, 76)", "box-shadow": "none" },
  "primary button hover": { "background-color": "rgb(5, 199, 147)" },
  "stage badge New": { "background-color": "rgb(235, 252, 247)", "color": "rgb(4, 127, 95)", "dot": { "background-color": "rgb(4, 159, 119)" } },
  "stage badge Negotiation": { "background-color": "rgb(236, 246, 249)", "color": "rgb(15, 120, 155)", "dot": { "background-color": "rgb(17, 138, 178)" } },
  "stage badge Won": { "background-color": "rgb(235, 240, 241)", "color": "rgb(7, 59, 76)", "dot": { "background-color": "rgb(7, 59, 76)" } },
  "stage badge Lost": { "background-color": "rgb(254, 240, 243)", "color": "rgb(217, 19, 66)", "dot": { "background-color": "rgb(239, 71, 111)" } },
  "Late pill": { "background-color": "rgb(217, 19, 66)", "color": "rgb(255, 255, 255)" },
  "status badge Lead": { "background-color": "rgb(254, 246, 243)", "color": "rgb(205, 57, 11)", "dot": { "background-color": "rgb(243, 89, 42)" } },
  "status badge Qualified": { "background-color": "rgb(255, 250, 240)", "color": "rgb(151, 100, 0)", "dot": { "background-color": "rgb(191, 128, 0)" } },
  "status badge Customer": { "background-color": "rgb(235, 252, 247)", "color": "rgb(4, 127, 95)", "dot": { "background-color": "rgb(4, 159, 119)" } },
  "chosen filter": { "background-color": "rgb(7, 59, 76)", "color": "rgb(255, 255, 255)" },
  "overdue chip": { "background-color": "rgb(217, 19, 66)", "color": "rgb(255, 255, 255)" },
  "count chip": { "background-color": "rgb(240, 244, 245)", "color": "rgb(82, 112, 122)" },
  "row menu": { "background-color": "rgb(255, 255, 255)", "color": "rgb(7, 59, 76)", "box-shadow": "rgba(7, 59, 76, 0.22) 0px 12px 32px 0px, rgba(7, 59, 76, 0.1) 0px 4px 8px 0px" },
  "menu delete item": { "color": "rgb(217, 19, 66)" },
  "menu item highlighted": { "background-color": "rgb(236, 246, 249)", "outline-color": "rgb(17, 138, 178)" },
  "dialog": { "background-color": "rgb(255, 255, 255)", "color": "rgb(7, 59, 76)", "box-shadow": "rgba(7, 59, 76, 0.22) 0px 12px 32px 0px, rgba(7, 59, 76, 0.1) 0px 4px 8px 0px" },
  "overlay": { "background-color": "rgba(7, 59, 76, 0.4)" },
  "destructive button": { "background-color": "rgb(217, 19, 66)", "color": "rgb(255, 255, 255)", "box-shadow": "none" },
  "destructive button hover": { "background-color": "rgb(192, 16, 57)" },
  "secondary button": { "background-color": "rgb(255, 255, 255)", "color": "rgb(7, 59, 76)", "box-shadow": "rgba(7, 59, 76, 0.06) 0px 1px 2px 0px, rgba(7, 59, 76, 0.06) 0px 4px 16px 0px" },
  "form input": { "background-color": "rgb(255, 255, 255)", "color": "rgb(7, 59, 76)", "border-top-color": "rgb(217, 19, 66)" },
  "stage control": { "background-color": "rgb(255, 250, 240)", "color": "rgb(151, 100, 0)" },
  "ticked checkbox": { "background-color": "rgb(4, 127, 95)", "border-top-color": "rgb(4, 127, 95)", "color": "rgb(255, 255, 255)" },
  "stage list": { "background-color": "rgb(255, 255, 255)", "color": "rgb(7, 59, 76)", "box-shadow": "rgba(7, 59, 76, 0.22) 0px 12px 32px 0px, rgba(7, 59, 76, 0.1) 0px 4px 8px 0px" },
  "column New": { "background-color": "rgb(6, 214, 160)", "color": "rgb(7, 59, 76)", "add": { "background-color": "rgba(7, 59, 76, 0.12)" } },
  "column New + hover": { "background-color": "rgba(7, 59, 76, 0.2)" },
  "column Qualified": { "background-color": "rgb(255, 193, 69)", "color": "rgb(7, 59, 76)", "add": { "background-color": "rgba(7, 59, 76, 0.12)" } },
  "column Qualified + hover": { "background-color": "rgba(7, 59, 76, 0.2)" },
  "column Proposal": { "background-color": "rgb(247, 140, 107)", "color": "rgb(7, 59, 76)", "add": { "background-color": "rgba(7, 59, 76, 0.12)" } },
  "column Proposal + hover": { "background-color": "rgba(7, 59, 76, 0.2)" },
  "column Negotiation": { "background-color": "rgb(15, 120, 155)", "color": "rgb(255, 255, 255)", "add": { "background-color": "rgba(255, 255, 255, 0.16)" } },
  "column Negotiation + hover": { "background-color": "rgba(255, 255, 255, 0.26)" },
  "column Won": { "background-color": "rgb(7, 59, 76)", "color": "rgb(255, 255, 255)", "add": { "background-color": "rgba(255, 255, 255, 0.16)" } },
  "column Won + hover": { "background-color": "rgba(255, 255, 255, 0.26)" },
  "column Lost": { "background-color": "rgb(217, 19, 66)", "color": "rgb(255, 255, 255)", "add": { "background-color": "rgba(255, 255, 255, 0.16)" } },
  "column Lost + hover": { "background-color": "rgba(255, 255, 255, 0.26)" },
  "card": { "background-color": "rgb(255, 255, 255)", "color": "rgb(7, 59, 76)", "box-shadow": "rgba(7, 59, 76, 0.06) 0px 1px 2px 0px, rgba(7, 59, 76, 0.06) 0px 4px 16px 0px" },
  "pipeline Midnight panel": { "background-color": "rgb(7, 59, 76)", "color": "rgb(255, 255, 255)" },
  "pipeline title": { "color": "rgb(255, 255, 255)" },
  "move menu": { "background-color": "rgb(255, 255, 255)", "color": "rgb(7, 59, 76)", "box-shadow": "rgba(7, 59, 76, 0.22) 0px 12px 32px 0px, rgba(7, 59, 76, 0.1) 0px 4px 8px 0px" },
  "Midnight panel": { "background-color": "rgb(7, 59, 76)", "color": "rgb(255, 255, 255)" },
  "dashboard title": { "color": "rgb(255, 255, 255)" },
  "headline tile": { "background-color": "rgba(205, 216, 219, 0.08)", "figure": { "color": "rgb(255, 255, 255)" } },
  "quiet button on Midnight": { "background-color": "rgba(0, 0, 0, 0)", "color": "rgb(205, 216, 219)" },
  "deals won panel": { "background-color": "rgb(255, 255, 255)", "color": "rgb(7, 59, 76)", "box-shadow": "rgba(7, 59, 76, 0.06) 0px 1px 2px 0px, rgba(7, 59, 76, 0.06) 0px 4px 16px 0px" },
  "quiet button": { "background-color": "rgba(0, 0, 0, 0)", "color": "rgb(15, 120, 155)" },
  "deals won marks": { "bar": { "fill": "rgb(4, 159, 119)" }, "grid": { "stroke": "rgb(220, 229, 232)" }, "yAxis": { "fill": "rgb(82, 112, 122)" }, "month": { "fill": "rgb(82, 112, 122)" }, "currentMonth": { "fill": "rgb(7, 59, 76)" } },
  "revenue marks": { "line": { "stroke": "rgb(6, 214, 160)" }, "area": { "fill": "url(\"#revenue-fill\")" }, "gradient": ["rgb(6, 214, 160)", "rgb(6, 214, 160)"], "grid": { "stroke": "rgba(205, 216, 219, 0.14)" }, "yAxis": { "fill": "rgb(205, 216, 219)" }, "month": { "fill": "rgb(205, 216, 219)" }, "currentMonth": { "fill": "rgb(255, 255, 255)" }, "point": { "fill": "rgb(7, 59, 76)", "stroke": "rgb(6, 214, 160)" }, "currentPoint": { "fill": "rgb(6, 214, 160)", "stroke": "rgb(255, 255, 255)" }, "highestLabel": { "fill": "rgb(6, 214, 160)" } },
  "revenue tooltip": { "background-color": "rgb(255, 255, 255)", "color": "rgb(7, 59, 76)", "box-shadow": "rgba(7, 59, 76, 0.22) 0px 12px 32px 0px, rgba(7, 59, 76, 0.1) 0px 4px 8px 0px" },
  "deals won tooltip": { "background-color": "rgb(255, 255, 255)", "color": "rgb(7, 59, 76)", "box-shadow": "rgba(7, 59, 76, 0.22) 0px 12px 32px 0px, rgba(7, 59, 76, 0.1) 0px 4px 8px 0px" },
  "deals won hover band": { "fill": "rgb(240, 244, 245)" },
  "revenue table": { "box": { "background-color": "rgb(255, 255, 255)" }, "color": "rgb(7, 59, 76)", "header": { "color": "rgb(82, 112, 122)", "border-bottom-color": "rgb(220, 229, 232)" } },
  "save message": { "background-color": "rgb(255, 255, 255)", "color": "rgb(23, 23, 23)", "border-top-color": "rgb(237, 237, 237)" },
};

function expectRecorded(name: string, actual: unknown) {
  expect(actual, name).toEqual(RECORDED[name]);
}

const BOX = ["background-color", "color", "box-shadow"];

test("page, top bar, panels, ink and buttons", async ({ page }) => {
  await page.goto("/deals");
  const table = page.getByRole("table");
  await expect(table.getByRole("row").nth(1)).toBeVisible();

  expectRecorded("page", await readStyle(page.locator("body"), "background-color", "color"));
  expectRecorded("top bar", await readStyle(page.getByRole("banner"), ...BOX));
  const nav = page.getByRole("navigation", { name: "Sections" });
  expectRecorded("section track", await readStyle(nav.getByRole("list"), "background-color"));
  expectRecorded("current section", await readStyle(nav.getByRole("link", { name: "Deals" }), "background-color", "color"));
  expectRecorded("other section", await readStyle(nav.getByRole("link", { name: "Contacts" }), "background-color", "color"));
  expectRecorded("h1", await readStyle(page.getByRole("heading", { level: 1 }), "color"));
  expectRecorded("muted text", await readStyle(page.locator("main h1 + p"), "color"));
  expectRecorded("table panel", await readStyle(page.locator("section", { has: table }), ...BOX));
  expectRecorded("table header", await readStyle(table.getByRole("columnheader").first(), "color", "border-bottom-color"));
  expectRecorded("table cell", await readStyle(table.getByRole("cell").first(), "color", "border-bottom-color"));
  expectRecorded("search input", await readStyle(page.getByRole("searchbox"), "background-color", "color", "border-top-color"));

  const primary = page.getByRole("button", { name: "New deal" });
  expectRecorded("primary button", await readStyle(primary, ...BOX));
  await primary.hover();
  expectRecorded("primary button hover", await readStyle(primary, "background-color"));
});

test("stage, status, Late and count badges", async ({ page }) => {
  await page.goto("/deals");
  const table = page.getByRole("table");
  for (const label of ["New", "Negotiation", "Won", "Lost"]) {
    const badge = table.getByText(label, { exact: true }).first();
    expectRecorded(`stage badge ${label}`, {
      ...(await readStyle(badge, "background-color", "color")),
      dot: await readStyle(badge.locator("span"), "background-color"),
    });
  }
  expectRecorded("Late pill", await readStyle(table.getByText("Late", { exact: true }).first(), "background-color", "color"));

  await page.goto("/contacts");
  for (const label of ["Lead", "Qualified", "Customer"]) {
    const badge = page.getByRole("table").getByText(label, { exact: true }).first();
    expectRecorded(`status badge ${label}`, {
      ...(await readStyle(badge, "background-color", "color")),
      dot: await readStyle(badge.locator("span"), "background-color"),
    });
  }
  expectRecorded("chosen filter", await readStyle(page.getByRole("radio", { checked: true }), "background-color", "color"));

  await page.goto("/");
  const followUps = page.getByRole("region", { name: "Follow-ups" });
  const chips = followUps.getByRole("heading", { level: 3 }).locator("span");
  expectRecorded("overdue chip", await readStyle(chips.first(), "background-color", "color"));
  expectRecorded("count chip", await readStyle(chips.last(), "background-color", "color"));
});

test("menus, dialogs, overlay, destructive and secondary buttons", async ({ page }) => {
  const [first] = await api<Array<{ name: string }>>("/deals");
  await page.goto("/deals");
  await page.getByRole("button", { name: `Actions for ${first.name}` }).click();
  const menu = page.getByRole("menu");
  expectRecorded("row menu", await readStyle(menu, ...BOX));
  const deleteItem = menu.getByRole("menuitem", { name: "Delete" });
  expectRecorded("menu delete item", await readStyle(deleteItem, "color"));
  await deleteItem.hover();
  expectRecorded("menu item highlighted", await readStyle(deleteItem, "background-color", "outline-color"));
  await deleteItem.click();

  const confirm = page.getByRole("alertdialog");
  expectRecorded("dialog", await readStyle(confirm, ...BOX));
  expectRecorded("overlay", await readStyle(confirm.locator("xpath=preceding-sibling::*[1]"), "background-color"));
  const destructive = confirm.getByRole("button", { name: /^Delete/ });
  expectRecorded("destructive button", await readStyle(destructive, ...BOX));
  await destructive.hover();
  expectRecorded("destructive button hover", await readStyle(destructive, "background-color"));
  expectRecorded("secondary button", await readStyle(confirm.getByRole("button", { name: "Cancel" }), ...BOX));
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "New deal" }).click();
  const form = page.getByRole("dialog", { name: "New deal" });
  await form.getByLabel("Name").blur(); // the border, not the focus color
  expectRecorded("form input", await readStyle(form.getByLabel("Name"), "background-color", "color", "border-top-color"));
});

test("the record page: stage control, timeline and a ticked checkbox", async ({ page }) => {
  const dealId = await firstDoneFollowUpDeal();
  await page.goto(`/deals/${dealId}`);
  const trigger = page.getByRole("combobox", { name: "Stage" });
  expectRecorded("stage control", await readStyle(trigger, "background-color", "color"));
  const ticked = page.getByRole("checkbox", { checked: true }).first();
  expectRecorded("ticked checkbox", await readStyle(ticked, "background-color", "border-top-color", "color"));
  await trigger.click();
  expectRecorded("stage list", await readStyle(page.getByRole("listbox"), ...BOX));
});

test("the board: column headings, their + buttons and cards", async ({ page }) => {
  await page.goto("/pipeline");
  await page.locator("[data-deal-id]").first().waitFor();
  for (const label of STAGE_LABELS) {
    const heading = column(page, label).locator("header");
    const add = heading.getByRole("button", { name: `Add deal to ${label}` });
    expectRecorded(`column ${label}`, {
      ...(await readStyle(heading, "background-color", "color")),
      add: await readStyle(add, "background-color"),
    });
    await add.hover();
    expectRecorded(`column ${label} + hover`, await readStyle(add, "background-color"));
  }
  const card = page.locator("[data-deal-id]").first();
  expectRecorded("card", await readStyle(card, ...BOX));
  expectRecorded("pipeline Midnight panel", await readStyle(page.locator("section.midnight"), "background-color", "color"));
  expectRecorded("pipeline title", await readStyle(page.getByRole("heading", { level: 1 }), "color"));
  await card.getByRole("button", { name: /^Move/ }).click();
  expectRecorded("move menu", await readStyle(page.getByRole("menu"), ...BOX));
});

test("the dashboard: Midnight panel, charts and tooltips", async ({ page }) => {
  await page.goto("/");
  const revenue = page.getByRole("application", { name: "Revenue won by month" });
  const dealsWon = page.getByRole("application", { name: "Deals won by month" });
  await dealsWon.locator(".recharts-bar-rectangle").first().waitFor();

  const midnight = page.locator("section.midnight").first();
  expectRecorded("Midnight panel", await readStyle(midnight, "background-color", "color"));
  expectRecorded("dashboard title", await readStyle(page.getByRole("heading", { level: 1 }), "color"));
  const tile = midnight.locator("dl > div").first();
  expectRecorded("headline tile", {
    ...(await readStyle(tile, "background-color")),
    figure: await readStyle(tile.locator("dd").first(), "color"),
  });
  const midnightQuiet = page.getByRole("region", { name: "Revenue won" }).getByRole("button", { name: "View as table" });
  expectRecorded("quiet button on Midnight", await readStyle(midnightQuiet, "background-color", "color"));

  const dealsPanel = page.getByRole("region", { name: "Deals won by month" });
  expectRecorded("deals won panel", await readStyle(dealsPanel, ...BOX));
  expectRecorded("quiet button", await readStyle(dealsPanel.getByRole("button", { name: "View as table" }), "background-color", "color"));
  expectRecorded("deals won marks", {
    bar: await readStyle(dealsWon.locator(".recharts-bar-rectangle path").first(), "fill"),
    grid: await readStyle(dealsWon.locator(".recharts-cartesian-grid-horizontal line").first(), "stroke"),
    yAxis: await readStyle(dealsWon.locator(".recharts-yAxis-tick-labels text").first(), "fill"),
    month: await readStyle(dealsWon.locator(".recharts-xAxis-tick-labels text").first(), "fill"),
    currentMonth: await readStyle(dealsWon.locator(".recharts-xAxis-tick-labels text").last(), "fill"),
  });
  expectRecorded("revenue marks", {
    line: await readStyle(revenue.locator(".recharts-line-curve"), "stroke"),
    area: await readStyle(revenue.locator(".recharts-area-area"), "fill"),
    gradient: await revenue.locator("#revenue-fill stop").evaluateAll((stops) => stops.map((s) => getComputedStyle(s).stopColor)),
    grid: await readStyle(revenue.locator(".recharts-cartesian-grid-horizontal line").first(), "stroke"),
    yAxis: await readStyle(revenue.locator(".recharts-yAxis-tick-labels text").first(), "fill"),
    month: await readStyle(revenue.locator(".recharts-xAxis-tick-labels text").first(), "fill"),
    currentMonth: await readStyle(revenue.locator(".recharts-xAxis-tick-labels text").last(), "fill"),
    point: await readStyle(revenue.locator(".recharts-line-dots circle").first(), "fill", "stroke"),
    currentPoint: await readStyle(revenue.locator(".recharts-line-dots circle").last(), "fill", "stroke"),
    highestLabel: await readStyle(revenue.locator(".recharts-line-dots text"), "fill"),
  });

  await revenue.focus();
  const revenueTooltip = page.getByRole("region", { name: "Revenue won" }).locator(".recharts-tooltip-wrapper > div");
  await expect(revenueTooltip).toBeVisible();
  expectRecorded("revenue tooltip", await readStyle(revenueTooltip, ...BOX));
  await dealsWon.focus();
  const dealsTooltip = dealsPanel.locator(".recharts-tooltip-wrapper > div");
  await expect(dealsTooltip).toBeVisible();
  expectRecorded("deals won tooltip", await readStyle(dealsTooltip, ...BOX));
  expectRecorded("deals won hover band", await readStyle(dealsWon.locator(".recharts-tooltip-cursor"), "fill"));

  await page.getByRole("region", { name: "Revenue won" }).getByRole("button", { name: "View as table" }).click();
  const revenueTable = page.getByRole("region", { name: "Revenue won" }).getByRole("table");
  expectRecorded("revenue table", {
    box: await readStyle(revenueTable.locator(".."), "background-color"),
    ...(await readStyle(revenueTable, "color")),
    header: await readStyle(revenueTable.getByRole("columnheader").first(), "color", "border-bottom-color"),
  });
});

test("a save message", async ({ page }) => {
  await page.goto("/");
  const followUps = page.getByRole("region", { name: "Follow-ups" });
  await followUps.getByRole("checkbox").first().click();
  const toast = page.locator("[data-sonner-toast]").first();
  await expect(toast).toBeVisible();
  expectRecorded("save message", await readStyle(toast, "background-color", "color", "border-top-color"));
});
