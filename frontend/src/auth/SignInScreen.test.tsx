import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthApiError, AuthRetryableFetchError, type AuthError } from "@supabase/auth-js";
import { vi } from "vitest";
import { api } from "../api/client";
import { fakeAuthClient, type FakeAuthClient } from "../test/fakeAuth";
import { jsonResponse } from "../test/render";
import { getAuthClient } from "./authClient";
import { SessionProvider } from "./session";
import { SignInScreen } from "./SignInScreen";

const settings = vi.hoisted(() => ({ standIn: false }));

vi.mock("./authClient", () => ({
  getAuthClient: vi.fn(),
  get usesStandIn() {
    return settings.standIn;
  },
}));

const WRONG_CREDENTIALS = "That email and password don't match. Try again.";

let auth: FakeAuthClient;

beforeEach(() => {
  settings.standIn = false;
  auth = fakeAuthClient();
  vi.mocked(getAuthClient).mockReturnValue(auth);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderScreen() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SessionProvider>
        <SignInScreen />
      </SessionProvider>
    </QueryClientProvider>,
  );
  return {
    email: screen.getByLabelText("Email"),
    password: screen.getByLabelText("Password"),
    button: screen.getByRole("button", { name: "Sign in" }),
  };
}

function failSignIn(error: AuthError) {
  auth.signInWithPassword.mockResolvedValue({ error });
}

function isAbove(first: Element, second: Element) {
  return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
}

test("the screen has a heading, the two fields, the button and the note under the panel", () => {
  renderScreen();
  expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
  expect(document.title).toBe("Sign in · Accountable");
  expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
  expect(
    screen.getByText("Need an account? Ask whoever runs Accountable for your team."),
  ).toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

test("focus starts in Email", () => {
  const { email } = renderScreen();
  expect(email).toHaveFocus();
});

test.each([["Email"], ["Password"]])("Enter in %s signs in", async (field) => {
  const { email, password } = renderScreen();
  await userEvent.type(email, " sam@example.com ");
  await userEvent.type(password, "local-only");
  await userEvent.type(screen.getByLabelText(field), "{Enter}");
  expect(auth.signInWithPassword).toHaveBeenCalledWith({
    email: "sam@example.com",
    password: "local-only",
  });
});

test("the button reads Signing in… while it works", async () => {
  auth.signInWithPassword.mockReturnValue(new Promise(() => {}));
  const { email, password, button } = renderScreen();
  await userEvent.type(email, "sam@example.com");
  await userEvent.type(password, "local-only");
  await userEvent.click(button);
  expect(screen.getByRole("button", { name: "Signing in…" })).toBeDisabled();
});

test("empty fields say what to enter, under each field, and focus Email", async () => {
  const { email, password, button } = renderScreen();
  await userEvent.click(button);
  expect(screen.getByText("Enter your email address")).toHaveAttribute("id", "sign-in-email-error");
  expect(email).toHaveAccessibleDescription("Enter your email address");
  expect(password).toHaveAccessibleDescription("Enter your password");
  expect(email).toHaveFocus();
  expect(auth.signInWithPassword).not.toHaveBeenCalled();
});

test("an email that doesn't look like one asks for one like name@company.com", async () => {
  const { email, password, button } = renderScreen();
  await userEvent.type(email, "sam@example");
  await userEvent.type(password, "local-only");
  await userEvent.click(button);
  expect(email).toHaveAccessibleDescription("Enter an email address like name@company.com");
  expect(email).toHaveFocus();
  expect(auth.signInWithPassword).not.toHaveBeenCalled();
});

test("a missing password focuses Password", async () => {
  const { email, password, button } = renderScreen();
  await userEvent.type(email, "sam@example.com");
  await userEvent.click(button);
  expect(email).not.toHaveAccessibleDescription();
  expect(password).toHaveAccessibleDescription("Enter your password");
  expect(password).toHaveFocus();
});

test("a wrong password shows above the fields, clears the password and focuses it", async () => {
  failSignIn(new AuthApiError("Invalid login credentials", 400, "invalid_credentials"));
  const { email, password, button } = renderScreen();
  await userEvent.type(email, "sam@example.com");
  await userEvent.type(password, "wrong");
  await userEvent.click(button);

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(WRONG_CREDENTIALS);
  expect(isAbove(alert, email)).toBe(true);
  expect(password).toHaveValue("");
  expect(password).toHaveFocus();
  expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
});

test("a wrong email gets the same message as a wrong password", async () => {
  failSignIn(new AuthApiError("Invalid login credentials", 400, "invalid_credentials"));
  const { email, password, button } = renderScreen();
  await userEvent.type(email, "nobody@example.com");
  await userEvent.type(password, "local-only");
  await userEvent.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent(WRONG_CREDENTIALS);
});

test.each([
  [
    "too many attempts",
    new AuthApiError("Request rate limit reached", 429, "over_request_rate_limit"),
    "Too many attempts. Wait a minute, then try again.",
  ],
  [
    "an unreachable service",
    new AuthRetryableFetchError("Failed to fetch", 0),
    "Couldn't reach the sign-in service. Check your internet connection and try again.",
  ],
])("%s shows its message", async (_case, error, message) => {
  failSignIn(error);
  const { email, password, button } = renderScreen();
  await userEvent.type(email, "sam@example.com");
  await userEvent.type(password, "local-only");
  await userEvent.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(password).toHaveFocus();
});

test("the session-ended note shows only after the backend ends the session", async () => {
  auth = fakeAuthClient({ signedIn: true });
  vi.mocked(getAuthClient).mockReturnValue(auth);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => jsonResponse(401, { detail: "Sign in" })),
  );
  renderScreen();
  await waitFor(() => expect(auth.onAuthStateChange).toHaveBeenCalled());
  expect(screen.queryByText(/Your session has ended/)).not.toBeInTheDocument();

  await act(() => api.get("/deals").catch(() => undefined));
  const note = screen.getByText("Your session has ended. Sign in to carry on.");
  expect(isAbove(note, screen.getByLabelText("Email"))).toBe(true);
});

test("the session-ended note gives way to a sign-in error", async () => {
  auth = fakeAuthClient({ signedIn: true });
  vi.mocked(getAuthClient).mockReturnValue(auth);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => jsonResponse(401, { detail: "Sign in" })),
  );
  const { email, password, button } = renderScreen();
  await act(() => api.get("/deals").catch(() => undefined));
  failSignIn(new AuthApiError("Invalid login credentials", 400, "invalid_credentials"));
  await userEvent.type(email, "sam@example.com");
  await userEvent.type(password, "wrong");
  await userEvent.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent(WRONG_CREDENTIALS);
  expect(screen.queryByText(/Your session has ended/)).not.toBeInTheDocument();
});

test("the stand-in's note shows only on a local copy", () => {
  renderScreen();
  expect(screen.queryByText(/Local copy/)).not.toBeInTheDocument();
});

test("on a local copy, the stand-in's note names the made-up people", () => {
  settings.standIn = true;
  renderScreen();
  expect(
    screen.getByText(
      "Local copy. Sign in as sam@example.com or maria@example.com with the password local-only.",
    ),
  ).toBeInTheDocument();
});
