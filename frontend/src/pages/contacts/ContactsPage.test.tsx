import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Contact } from "../../api/types";
import { contact } from "../../test/factories";
import { jsonResponse, mockFetch, renderWithProviders } from "../../test/render";
import { ContactsPage } from "./ContactsPage";

const maria = contact({
  id: 5,
  name: "Maria Lopez",
  status: "customer",
  job_title: "Head of Operations",
  organization_id: 1,
  organization_name: "Brightwater Analytics",
  email: "maria@brightwater.io",
  phone: "555-0101",
});
const james = contact({ id: 6, name: "James Whitaker" });
const priya = contact({
  id: 7,
  name: "Priya Shah",
  job_title: "Analyst",
  organization_id: 2,
  organization_name: "Halcyon Health",
  email: "priya@halcyon.health",
  phone: "555-0199",
});

function renderContacts(handlers: Record<string, (body: unknown) => unknown> = {}) {
  const calls = mockFetch({
    "GET /contacts": () => [maria, james, priya],
    "GET /organizations": () => [],
    ...handlers,
  });
  renderWithProviders(<ContactsPage />);
  return calls;
}

function rowFor(name: string) {
  const row = screen.getByRole("link", { name }).closest("tr");
  if (!row) throw new Error(`No row for ${name}`);
  return row;
}

function columnValues(column: number) {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[column].textContent);
}

async function chooseRowAction(name: string, action: "Edit" | "Delete") {
  await userEvent.click(await screen.findByRole("button", { name: `Actions for ${name}` }));
  await userEvent.click(await screen.findByRole("menuitem", { name: action }));
}

test("each row links to the contact and its organization, and emails open a new message", async () => {
  renderContacts();
  expect(await screen.findByRole("link", { name: "Maria Lopez" })).toHaveAttribute(
    "href",
    "/contacts/5",
  );
  const row = rowFor("Maria Lopez");
  expect(within(row).getByRole("link", { name: "Brightwater Analytics" })).toHaveAttribute(
    "href",
    "/organizations/1",
  );
  expect(within(row).getByRole("link", { name: "maria@brightwater.io" })).toHaveAttribute(
    "href",
    "mailto:maria@brightwater.io",
  );
  expect(within(row).getByText("Customer")).toBeInTheDocument();
  expect(within(row).getByText("555-0101")).toBeInTheDocument();
  expect(within(rowFor("James Whitaker")).getAllByRole("link")).toHaveLength(1);
});

test.each([
  ["Job title", 2, ["Analyst", "Head of Operations", ""]],
  ["Organization", 3, ["Brightwater Analytics", "Halcyon Health", ""]],
  ["Email", 4, ["maria@brightwater.io", "priya@halcyon.health", ""]],
  ["Phone", 5, ["555-0101", "555-0199", ""]],
])("sorting by %s puts contacts without one last", async (heading, column, expected) => {
  renderContacts();
  await screen.findByRole("link", { name: "Maria Lopez" });
  const header = screen.getByRole("columnheader", { name: new RegExp(heading) });
  await userEvent.click(within(header).getByRole("button"));
  expect(columnValues(column)).toEqual(expected);
});

test("searching matches the organization and job title as well as the name", async () => {
  renderContacts();
  const search = await screen.findByRole("searchbox", { name: "Search contacts" });
  await userEvent.type(search, "halcyon");
  expect(columnValues(0)).toEqual(["Priya Shah"]);
  await userEvent.clear(search);
  await userEvent.type(search, "operations");
  expect(columnValues(0)).toEqual(["Maria Lopez"]);
});

test("New contact opens an empty form", async () => {
  renderContacts();
  await screen.findByRole("link", { name: "Maria Lopez" });
  await userEvent.click(screen.getByRole("button", { name: "New contact" }));
  const form = await screen.findByRole("dialog", { name: "New contact" });
  expect(within(form).getByRole("textbox", { name: /Name/ })).toHaveValue("");
  await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Edit in a row's menu opens that contact's form", async () => {
  renderContacts();
  await chooseRowAction("Maria Lopez", "Edit");
  const form = await screen.findByRole("dialog", { name: "Edit contact" });
  expect(within(form).getByRole("textbox", { name: /Name/ })).toHaveValue("Maria Lopez");
});

test("Delete in a row's menu asks first, then deletes the contact and refreshes the list", async () => {
  let rows: Contact[] = [maria, james, priya];
  const calls = renderContacts({
    "GET /contacts": () => rows,
    "GET /contacts/6/delete-impact": () => ({ activities: 0, deals: 0 }),
    "DELETE /contacts/6": () => {
      rows = [maria, priya];
      return new Response(null, { status: 204 });
    },
  });
  await chooseRowAction("James Whitaker", "Delete");
  const confirm = await screen.findByRole("alertdialog", { name: "Delete James Whitaker?" });
  await within(confirm).findByText("This can't be undone.");
  await userEvent.click(within(confirm).getByRole("button", { name: "Delete contact" }));

  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  await waitFor(() =>
    expect(screen.queryByRole("link", { name: "James Whitaker" })).not.toBeInTheDocument(),
  );
  expect(calls.some((call) => call.method === "DELETE" && call.path === "/contacts/6")).toBe(true);
});

test("with no contacts yet, it says so and offers to add one", async () => {
  renderContacts({ "GET /contacts": () => [] });
  expect(
    await screen.findByText(
      "No contacts yet. Add the people you sell to and keep track of every conversation.",
    ),
  ).toBeVisible();
  const addButtons = screen.getAllByRole("button", { name: "New contact" });
  await userEvent.click(addButtons[addButtons.length - 1]);
  expect(await screen.findByRole("dialog", { name: "New contact" })).toBeInTheDocument();
});

test("if the contacts can't load, Try again loads them", async () => {
  let fail = true;
  renderContacts({ "GET /contacts": () => (fail ? jsonResponse(500, {}) : [maria]) });
  expect(await screen.findByText("Couldn't load contacts.")).toBeInTheDocument();
  fail = false;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("link", { name: "Maria Lopez" })).toBeInTheDocument();
});
