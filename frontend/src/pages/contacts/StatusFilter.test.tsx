import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockFetch, renderWithProviders } from "../../test/render";
import { contact } from "../../test/factories";
import { ContactsPage } from "./ContactsPage";

const contacts = [
  contact({ name: "Ana Lead", status: "lead" }),
  contact({ name: "Ben Lead", status: "lead" }),
  contact({ name: "Cara Qualified", status: "qualified" }),
  contact({ name: "Ana Customer", status: "customer" }),
];

function rowNames() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);
}

test("counts for All, Leads, Qualified and Customers", async () => {
  mockFetch({ "GET /contacts": () => contacts });
  renderWithProviders(<ContactsPage />);
  const filter = await screen.findByRole("radiogroup", { name: "Show contacts" });
  const options = within(filter)
    .getAllByRole("radio")
    .map((r) => r.textContent);
  expect(options).toEqual(["All4", "Leads2", "Qualified1", "Customers1"]);
});

test("choosing one filters the rows together with the search", async () => {
  mockFetch({ "GET /contacts": () => contacts });
  renderWithProviders(<ContactsPage />);
  await screen.findByRole("radiogroup");
  await userEvent.click(screen.getByRole("radio", { name: /Leads/ }));
  expect(rowNames()).toEqual(["Ana Lead", "Ben Lead"]);
  expect(screen.getByTestId("location").textContent).toContain("status=lead");
  await userEvent.type(screen.getByRole("searchbox"), "ana");
  expect(rowNames()).toEqual(["Ana Lead"]);
  // Both stay in the address: the search doesn't drop the status.
  expect(screen.getByTestId("location").textContent).toBe("/?status=lead&q=ana");
  await userEvent.click(screen.getByRole("radio", { name: /All/ }));
  expect(rowNames()).toEqual(["Ana Customer", "Ana Lead"]);
});

test("the filter is read from the address", async () => {
  mockFetch({ "GET /contacts": () => contacts });
  renderWithProviders(<ContactsPage />, { route: "/?status=customer" });
  await screen.findByRole("radiogroup");
  expect(screen.getByRole("radio", { name: /Customers/ })).toBeChecked();
  expect(rowNames()).toEqual(["Ana Customer"]);
});
