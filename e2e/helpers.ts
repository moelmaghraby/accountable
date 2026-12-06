import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const TEST_DB_PATH = join(root, "e2e", ".tmp", "accountable.db");
export const API = "http://127.0.0.1:8100/api";

/** Reset the test database to the sample data, through the same command a user runs. */
export function reseed(large = false) {
  execFileSync("uv", ["run", "--frozen", "python", "-m", "accountable.seed", "--yes", ...(large ? ["--large"] : [])], {
    cwd: root,
    env: { ...process.env, ACCOUNTABLE_DB_PATH: TEST_DB_PATH },
    stdio: "pipe",
    shell: process.platform === "win32",
  });
}

/** Read straight from the backend, to compare with the screen. */
export async function api<T = any>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method: init?.method ?? "GET",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  if (!response.ok) throw new Error(`${init?.method ?? "GET"} ${path} returned ${response.status}`);
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

let counter = 0;
/** A name no other test uses. */
export function unique(prefix: string) {
  counter += 1;
  return `${prefix} ${Date.now().toString(36)}${counter}`;
}

export function money(cents: number) {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(cents / 100);
}

/** Today in the computer's local time, as YYYY-MM-DD, plus `days`. */
export function isoDay(days = 0) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function shortDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function dialog(page: Page, name: string | RegExp) {
  return page.getByRole("dialog", { name });
}

/** Open a table row's menu and choose an action. */
export async function rowAction(page: Page, rowName: string, action: "Edit" | "Delete") {
  await page.getByRole("button", { name: `Actions for ${rowName}` }).click();
  await page.getByRole("menuitem", { name: action }).click();
}

/** Choose a record in a searchable picker. */
export async function pick(page: Page, picker: Locator, name: string) {
  await picker.click();
  await page.getByRole("combobox", { name: /^Search/ }).fill(name);
  await page.getByRole("option", { name, exact: true }).click();
}

export async function expectToast(page: Page, text: string) {
  await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
}

/** Drag a card with real mouse events, in small steps, so dnd-kit sees a drag. */
export async function dragCard(page: Page, card: Locator, target: Locator, position: "top" | "bottom" | "middle" = "middle") {
  const from = await card.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error("Card or target isn't visible");
  const startX = from.x + from.width / 2;
  const startY = from.y + Math.min(20, from.height / 2);
  const endX = to.x + to.width / 2;
  const endY = position === "top" ? to.y + 4 : position === "bottom" ? to.y + to.height - 4 : to.y + to.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 8, startY + 8, { steps: 4 });
  await page.mouse.move(endX, endY, { steps: 20 });
  await page.mouse.move(endX, endY + 1, { steps: 2 });
  await page.waitForTimeout(100);
  await page.mouse.up();
}

// --- The board -------------------------------------------------------------------

export const STAGE_LABELS = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"] as const;
export type StageLabel = (typeof STAGE_LABELS)[number];

export function column(page: Page, label: StageLabel) {
  return page.getByRole("region", { name: new RegExp(`^${label}`) });
}

export function card(page: Page, dealId: number) {
  return page.locator(`[data-deal-id="${dealId}"]`);
}

/** The deal ids in a column, top to bottom. */
export async function columnIds(page: Page, label: StageLabel): Promise<number[]> {
  await page.locator("[data-deal-id]").first().waitFor(); // the board has loaded
  return column(page, label)
    .locator("[data-deal-id]")
    .evaluateAll((nodes) => nodes.map((node) => Number((node as HTMLElement).dataset.dealId)));
}

/** Expected revenue, rounded half up to the cent, as the app works it out. */
export function expected(cards: Array<{ value_cents: number; probability: number }>) {
  return Math.floor((cards.reduce((sum, c) => sum + c.value_cents * c.probability, 0) + 50) / 100);
}

/** dnd-kit's live region, which the screen reader reads during a move. */
export function liveRegion(page: Page) {
  return page.locator('[id^="DndLiveRegion"]');
}

// --- Light and dark mode -----------------------------------------------------------

/** Start every page load in this test in `mode`, as if it had been chosen earlier (MODE-2). */
export async function startInMode(page: Page, mode: "light" | "dark") {
  await page.addInitScript((saved) => localStorage.setItem("accountable-mode", saved), mode);
}

// --- Accessibility -----------------------------------------------------------------

const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** Axe finds no WCAG 2 AA violations on the page as it is now (A11Y-3). */
export async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
  const summary = results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
  expect(summary).toEqual([]);
}
