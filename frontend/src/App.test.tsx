import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { vi } from "vitest";
import { App } from "./App";
import { getAuthClient } from "./auth/authClient";
import { fakeAuthClient, type FakeAuthClient } from "./test/fakeAuth";

vi.mock("./auth/authClient", () => ({ getAuthClient: vi.fn(), usesStandIn: false }));

let auth: FakeAuthClient;

beforeEach(() => {
  auth = fakeAuthClient({ signedIn: true });
  vi.mocked(getAuthClient).mockReturnValue(auth);
});

/** Every request stays pending, so each page shows its loading state. */
function holdAllRequests() {
  const fetchMock = vi.fn(() => new Promise<Response>(() => {}));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderAppAt(path: string) {
  window.history.replaceState(null, "", path);
  const fetchMock = holdAllRequests();
  return { ...render(<App />), fetchMock };
}

function signedOut() {
  auth = fakeAuthClient({ signedIn: false });
  vi.mocked(getAuthClient).mockReturnValue(auth);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test.each([
  ["/", "Dashboard"],
  ["/pipeline", "Pipeline"],
  ["/deals", "Deals"],
  ["/deals/3", "Deal"],
  ["/contacts", "Contacts"],
  ["/contacts/3", "Contact"],
  ["/organizations", "Organizations"],
  ["/organizations/3", "Organization"],
  ["/no/such/page", "Not found"],
])("%s opens the %s page", async (path, title) => {
  renderAppAt(path);
  await waitFor(() => expect(document.title).toBe(`${title} · Accountable`));
});

test("nothing shows until the session is known", async () => {
  auth.onAuthStateChange.mockImplementation(() => ({
    data: { subscription: { unsubscribe: () => true } },
  }));
  const { fetchMock } = renderAppAt("/deals");
  await act(async () => {});
  expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();
});

test.each([["/"], ["/pipeline"], ["/deals/3"], ["/organizations"], ["/no/such/page"]])(
  "signed out, %s shows the sign-in screen, keeps the address and requests nothing",
  async (path) => {
    signedOut();
    const { fetchMock } = renderAppAt(path);
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Sections" })).not.toBeInTheDocument();
    expect(window.location.pathname).toBe(path);
    expect(fetchMock).not.toHaveBeenCalled();
  },
);

test("after signing in, the page at the address opens", async () => {
  signedOut();
  renderAppAt("/deals/3");
  await userEvent.type(await screen.findByLabelText("Email"), "sam@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "local-only");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await waitFor(() => expect(document.title).toBe("Deal · Accountable"));
  expect(window.location.pathname).toBe("/deals/3");
});

test("signing out in another tab shows the sign-in screen at the same address", async () => {
  renderAppAt("/contacts");
  await screen.findByRole("navigation", { name: "Sections" });
  act(() => auth.emit("SIGNED_OUT", null));
  expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
  expect(window.location.pathname).toBe("/contacts");
});

test("every page has the five sections, with the current one marked", async () => {
  renderAppAt("/contacts");
  const sections = await screen.findByRole("navigation", { name: "Sections" });
  expect(
    within(sections)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(["Dashboard", "Pipeline", "Deals", "Contacts", "Organizations"]);
  expect(within(sections).getByRole("link", { name: "Contacts" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("choosing a section opens its page", async () => {
  renderAppAt("/no/such/page");
  const sections = await screen.findByRole("navigation", { name: "Sections" });
  await userEvent.click(within(sections).getByRole("link", { name: "Organizations" }));
  expect(window.location.pathname).toBe("/organizations");
  await waitFor(() => expect(document.title).toBe("Organizations · Accountable"));
});

test("save and error messages take their colors from the toast tokens", async () => {
  renderAppAt("/no/such/page");
  act(() => {
    toast.success("Saved");
  });
  const message = await screen.findByText("Saved");
  const toaster = message.closest<HTMLElement>("[data-sonner-toaster]");
  expect(toaster?.style.getPropertyValue("--normal-bg")).toBe("var(--toast-bg)");
  expect(toaster?.style.getPropertyValue("--normal-border")).toBe("var(--toast-border)");
  expect(toaster?.style.getPropertyValue("--normal-text")).toBe("var(--toast-text)");
});
