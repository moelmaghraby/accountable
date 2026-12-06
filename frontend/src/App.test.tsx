import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { vi } from "vitest";
import { App } from "./App";

/** Every request stays pending, so each page shows its loading state. */
function holdAllRequests() {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise<Response>(() => {})),
  );
}

function renderAppAt(path: string) {
  window.history.replaceState(null, "", path);
  holdAllRequests();
  return render(<App />);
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

test("every page has the five sections, with the current one marked", async () => {
  renderAppAt("/contacts");
  const sections = screen.getByRole("navigation", { name: "Sections" });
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
  const sections = screen.getByRole("navigation", { name: "Sections" });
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
