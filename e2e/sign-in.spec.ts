// Signing in (AUTH-1 to AUTH-5) and the backend's sign-in check (RULE-16), through the stand-in
// for Supabase Auth (RUN-5).
import type { Browser, Page, Route } from "@playwright/test";
import { expect, test } from "./fixtures";
import { API, AUTH, MARIA, SAM, SIGNED_OUT, STAND_IN_PASSWORD, api, reseed, signIn } from "./helpers";

test.beforeAll(() => reseed());

const WRONG_CREDENTIALS = "That email and password don't match. Try again.";
const SESSION_ENDED = "Your session has ended. Sign in to carry on.";
const STAND_IN_NOTE = "Local copy. Sign in as sam@example.com or maria@example.com with the password local-only.";

function signInHeading(page: Page) {
  return page.getByRole("heading", { level: 1, name: "Sign in", exact: true });
}

function fields(page: Page) {
  return {
    email: page.getByLabel("Email", { exact: true }),
    password: page.getByLabel("Password", { exact: true }),
    button: page.getByRole("button", { name: "Sign in", exact: true }),
  };
}

/** Every request this page makes to the backend's API. */
function apiRequests(page: Page) {
  const seen: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api")) seen.push(`${request.method()} ${request.url()}`);
  });
  return seen;
}

/**
 * A browser context of its own, signed in through the screen, for tests that sign out: signing
 * out ends that session at the stand-in, so it must never be the shared saved session. Playwright
 * gives a new context the project's saved session unless told otherwise.
 */
async function ownSession(browser: Browser, baseURL: string | undefined, person = MARIA, path = "/") {
  const context = await browser.newContext({ baseURL, storageState: SIGNED_OUT });
  const page = await context.newPage();
  await signIn(page, person, path);
  return { context, page };
}

/** Answer the auth client's sign-in with `status` and Supabase's error body. */
async function answerSignIn(page: Page, status: number, errorCode: string) {
  await page.route(`${AUTH}/token?grant_type=password`, (route) =>
    route.fulfill({
      status,
      headers: { "Access-Control-Allow-Origin": "*" },
      json: { code: status, error_code: errorCode, msg: "Faked by the test" },
    }),
  );
}

async function tryToSignIn(page: Page, email: string, password: string) {
  const { email: emailField, password: passwordField, button } = fields(page);
  await emailField.fill(email);
  await passwordField.fill(password);
  await button.click();
}

test.describe("signed out", () => {
  test.use({ storageState: SIGNED_OUT });

  test("every address shows the sign-in screen, keeps the address and loads no data", async ({ page }) => {
    const [deal] = await api<Array<{ id: number }>>("/deals");
    const [contact] = await api<Array<{ id: number }>>("/contacts");
    const [organization] = await api<Array<{ id: number }>>("/organizations");
    const requests = apiRequests(page);
    for (const path of [
      "/",
      "/pipeline",
      "/deals",
      `/deals/${deal.id}`,
      "/contacts",
      `/contacts/${contact.id}`,
      "/organizations",
      `/organizations/${organization.id}`,
      "/no/such/page",
    ]) {
      await page.goto(path);
      await expect(signInHeading(page)).toBeVisible();
      await expect(page.getByRole("banner")).toHaveCount(0);
      expect(new URL(page.url()).pathname).toBe(path);
      await expect(page).toHaveTitle("Sign in · Accountable");
    }
    expect(requests).toEqual([]);
  });

  test("the screen starts in Email, offers no other way in, and shows the stand-in's note", async ({ page }) => {
    await page.goto("/deals");
    await expect(fields(page).email).toBeFocused();
    await expect(page.getByText(STAND_IN_NOTE, { exact: true })).toBeVisible();
    await expect(page.getByText("Need an account? Ask whoever runs Accountable for your team.", { exact: true })).toBeVisible();
    await expect(page.getByRole("link")).toHaveCount(0);
  });

  test("signing in at a deal's address opens that deal", async ({ page }) => {
    const [deal] = await api<Array<{ id: number; name: string }>>("/deals");
    await signIn(page, SAM, `/deals/${deal.id}`);
    await expect(page.getByRole("heading", { level: 1, name: deal.name })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(`/deals/${deal.id}`);
  });

  test("Enter in the password field signs in", async ({ page }) => {
    await page.goto("/contacts");
    await fields(page).email.fill(SAM.email);
    await fields(page).password.fill(STAND_IN_PASSWORD);
    await fields(page).password.press("Enter");
    await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
  });

  test("empty and malformed fields say what to enter, under each field", async ({ page }) => {
    await page.goto("/");
    const { email, password, button } = fields(page);
    await button.click();
    await expect(email).toHaveAccessibleDescription("Enter your email address");
    await expect(password).toHaveAccessibleDescription("Enter your password");
    await expect(email).toBeFocused();

    await email.fill("sam@example");
    await password.fill(STAND_IN_PASSWORD);
    await email.press("Enter");
    await expect(email).toHaveAccessibleDescription("Enter an email address like name@company.com");
    await expect(signInHeading(page)).toBeVisible();
  });

  test("a wrong password or a wrong email gets the same message, and clears the password", async ({ page, allowConsole }) => {
    allowConsole(/Failed to load resource: the server responded with a status of 400/);
    await page.goto("/");
    for (const [email, password] of [
      [SAM.email, "not-the-password"],
      ["nobody@example.com", STAND_IN_PASSWORD],
    ]) {
      await tryToSignIn(page, email, password);
      await expect(page.getByRole("alert")).toHaveText(WRONG_CREDENTIALS);
      await expect(fields(page).password).toHaveValue("");
      await expect(fields(page).password).toBeFocused();
    }
  });

  test("the button reads Signing in… while it works", async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(`${AUTH}/token?grant_type=password`, async (route: Route) => {
      await held;
      await route.continue();
    });
    await page.goto("/");
    await tryToSignIn(page, SAM.email, STAND_IN_PASSWORD);
    await expect(page.getByRole("button", { name: "Signing in…" })).toBeDisabled();
    release();
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  });

  test("too many attempts says to wait", async ({ page, allowConsole }) => {
    allowConsole(/Failed to load resource: the server responded with a status of 429/);
    await answerSignIn(page, 429, "over_request_rate_limit");
    await page.goto("/");
    await tryToSignIn(page, SAM.email, STAND_IN_PASSWORD);
    await expect(page.getByRole("alert")).toHaveText("Too many attempts. Wait a minute, then try again.");
    await expect(fields(page).password).toBeFocused();
  });

  test("an unreachable sign-in service says so", async ({ page, allowConsole }) => {
    allowConsole(/Failed to load resource: net::ERR_CONNECTION_REFUSED/);
    await page.route(`${AUTH}/**`, (route) => route.abort("connectionrefused"));
    await page.goto("/");
    await tryToSignIn(page, SAM.email, STAND_IN_PASSWORD);
    await expect(page.getByRole("alert")).toHaveText(
      "Couldn't reach the sign-in service. Check your internet connection and try again.",
    );
  });
});

test("the session survives a reload and a new tab", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(page.getByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
  const other = await page.context().newPage();
  await other.goto("/deals");
  await expect(other.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
  await other.close();
});

test("signing out in one tab shows the sign-in screen in the other, at its address", async ({ browser, baseURL }) => {
  const { context, page } = await ownSession(browser, baseURL);
  const other = await context.newPage();
  await other.goto("/organizations");
  await expect(other.getByRole("heading", { level: 1, name: "Organizations" })).toBeVisible();

  // Until the menu's Sign out arrives (MENU-2), call the app's own signOut() from its module.
  await page.evaluate(async (path) => {
    const session: { signOut(): Promise<void> } = await import(/* @vite-ignore */ path);
    await session.signOut();
  }, "/src/auth/session.tsx");
  await expect(signInHeading(page)).toBeVisible();
  await expect(signInHeading(other)).toBeVisible();
  expect(new URL(other.url()).pathname).toBe("/organizations");
  await other.reload();
  await expect(signInHeading(other)).toBeVisible();
  await context.close();
});

test("a 401 from the API shows the session-ended note at the same address", async ({ browser, baseURL }) => {
  const [deal] = await api<Array<{ id: number; name: string }>>("/deals");
  const { context, page } = await ownSession(browser, baseURL);
  // Only the API, not the app's own modules under /src/api/.
  const isApi = (url: URL) => url.pathname.startsWith("/api/");
  await page.route(isApi, (route) => route.fulfill({ status: 401, json: { detail: "Sign in to carry on" } }));
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByText(SESSION_ENDED, { exact: true })).toBeVisible();
  await expect(signInHeading(page)).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(`/deals/${deal.id}`);

  await page.unroute(isApi);
  await tryToSignIn(page, MARIA.email, STAND_IN_PASSWORD);
  await expect(page.getByRole("heading", { level: 1, name: deal.name })).toBeVisible();
  await context.close();
});

// Every route but GET /api/health (RULE-16). backend/tests/test_auth.py walks the app's own route
// list; this checks the same through the running app, as a browser would call it.
const ROUTES = [
  "GET /dashboard",
  "GET /pipeline",
  "GET /me",
  "GET /organizations",
  "POST /organizations",
  "GET /organizations/1",
  "PATCH /organizations/1",
  "DELETE /organizations/1",
  "GET /organizations/1/delete-impact",
  "GET /contacts",
  "POST /contacts",
  "GET /contacts/1",
  "PATCH /contacts/1",
  "DELETE /contacts/1",
  "GET /contacts/1/delete-impact",
  "GET /contacts/1/timeline",
  "GET /deals",
  "POST /deals",
  "GET /deals/1",
  "PATCH /deals/1",
  "DELETE /deals/1",
  "GET /deals/1/delete-impact",
  "GET /deals/1/timeline",
  "POST /deals/1/move",
  "POST /activities",
  "PATCH /activities/1",
  "DELETE /activities/1",
];

test("every API route refuses a request without a good token, and changes nothing", async () => {
  const before = await Promise.all(["/organizations", "/contacts", "/deals"].map((path) => api<unknown[]>(path)));
  for (const authorization of [undefined, "Bearer not-a-token", `Basic ${btoa(`${SAM.email}:${STAND_IN_PASSWORD}`)}`]) {
    for (const route of ROUTES) {
      const [method, path] = route.split(" ");
      const response = await fetch(`${API}${path}`, {
        method,
        headers: {
          ...(authorization ? { Authorization: authorization } : {}),
          ...(method === "POST" || method === "PATCH" ? { "Content-Type": "application/json" } : {}),
        },
        body: method === "POST" || method === "PATCH" ? JSON.stringify({ name: "Not allowed" }) : undefined,
      });
      expect(response.status, `${route} with ${authorization ?? "no token"}`).toBe(401);
    }
  }
  const after = await Promise.all(["/organizations", "/contacts", "/deals"].map((path) => api<unknown[]>(path)));
  expect(after).toEqual(before);
  expect((await fetch(`${API}/health`)).status).toBe(200);
});
