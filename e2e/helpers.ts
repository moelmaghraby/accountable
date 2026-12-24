import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const API = "http://127.0.0.1:8100/api";
// The test database, relative to the repo root (e2e/start-api.mjs starts the backend on it).
const TEST_DATABASE_URL = "sqlite:///e2e/.tmp/accountable.db";

/** Reset the test database to the sample data, through the same command a user runs. */
export function reseed(large = false) {
  execFileSync("uv", ["run", "--frozen", "python", "-m", "accountable.seed", "--yes", ...(large ? ["--large"] : [])], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: "pipe",
    shell: process.platform === "win32",
  });
}

// --- Signing in ----------------------------------------------------------------------

/** A made-up person the stand-in for Supabase Auth knows (RUN-5). */
export interface Person {
  email: string;
  name: string;
}
export const SAM: Person = { email: "sam@example.com", name: "Sam Lee" };
export const MARIA: Person = { email: "maria@example.com", name: "Maria Lopez" };
export const STAND_IN_PASSWORD = "local-only";
export const AUTH = "http://127.0.0.1:8200/auth/v1";

/** Storage with nobody signed in: `test.use({ storageState: SIGNED_OUT })` for a signed-out page. */
export const SIGNED_OUT = { cookies: [], origins: [] };

/** Sign in through the sign-in screen at `path`, on a page nobody is signed in on. */
export async function signIn(page: Page, person: Person = SAM, path = "/") {
  await page.goto(path);
  await page.getByLabel("Email", { exact: true }).fill(person.email);
  await page.getByLabel("Password", { exact: true }).fill(STAND_IN_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toHaveCount(0);
  await expect(page.getByRole("banner")).toBeVisible();
}

/** The backend refuses this signed-in page's session from now on, so it ends (AUTH-5). */
export async function endSession(page: Page, path = "/deals") {
  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    (route) => route.fulfill({ status: 401, json: { detail: "Not signed in" } }),
  );
  await page.goto(path);
  await expect(page.getByText(SIGN_IN_TEXT.sessionEnded)).toBeVisible();
}

// The sign-in screen's words (AUTH-2, AUTH-5, RUN-5).
export const SIGN_IN_TEXT = {
  emailMissing: "Enter your email address",
  wrongCredentials: "That email and password don't match. Try again.",
  sessionEnded: "Your session has ended. Sign in to carry on.",
  standIn: "Local copy. Sign in as sam@example.com or maria@example.com with the password local-only.",
};

/** The browser's own line for the sign-in screen's refused requests, which tests allow. */
export const REFUSED_REQUEST = /Failed to load resource: the server responded with a status of 40[01]/;

/**
 * The sign-in screen's states, for the accessibility and focus checks, on a signed-out page.
 * Each starts from the one before.
 */
export const SIGN_IN_STATES: Array<[string, (page: Page) => Promise<void>]> = [
  [
    "empty, with the stand-in note",
    async (page) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
      await expect(page.getByText(SIGN_IN_TEXT.standIn)).toBeVisible();
    },
  ],
  [
    "with the fields' errors",
    async (page) => {
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(page.getByText(SIGN_IN_TEXT.emailMissing)).toBeVisible();
    },
  ],
  [
    "with a wrong password",
    async (page) => {
      await page.getByLabel("Email", { exact: true }).fill(SAM.email);
      await page.getByLabel("Password", { exact: true }).fill("not-the-password");
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await expect(page.getByRole("alert")).toHaveText(SIGN_IN_TEXT.wrongCredentials);
    },
  ],
  [
    "after the session ended",
    async (page) => {
      await signIn(page, SAM);
      await endSession(page);
    },
  ],
];

const tokens = new Map<string, { accessToken: string; expiresAt: number }>();

/** An access token for `person` from the stand-in, kept until a minute before it expires. */
export async function accessToken(person: Person = SAM): Promise<string> {
  const kept = tokens.get(person.email);
  if (kept && kept.expiresAt - 60 > Date.now() / 1000) return kept.accessToken;
  const response = await fetch(`${AUTH}/token?grant_type=password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: person.email, password: STAND_IN_PASSWORD }),
  });
  if (!response.ok) throw new Error(`Signing in as ${person.email} returned ${response.status}`);
  const session = (await response.json()) as { access_token: string; expires_at: number };
  tokens.set(person.email, { accessToken: session.access_token, expiresAt: session.expires_at });
  return session.access_token;
}

/** Read from or write to the backend directly, signed in as `as` (Sam Lee unless given). */
export async function api<T = any>(path: string, init?: { method?: string; body?: unknown; as?: Person }): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${await accessToken(init?.as)}` };
  if (init?.body) headers["Content-Type"] = "application/json";
  const response = await fetch(`${API}${path}`, {
    method: init?.method ?? "GET",
    headers,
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
export async function startInMode(page: Page, mode: "light" | "dark" | "system") {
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
