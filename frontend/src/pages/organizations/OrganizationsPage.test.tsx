import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { OrganizationListItem } from "../../api/types";
import { jsonResponse, mockFetch, renderWithProviders } from "../../test/render";
import { OrganizationsPage, websiteHref } from "./OrganizationsPage";

test("a failed refresh keeps the table that already loaded", async () => {
  let fail = false;
  const row = {
    id: 1,
    name: "Northwind Traders",
    website: null,
    industry: null,
    notes: null,
    created_at: "2026-12-01T10:00:00+00:00",
    updated_at: "2026-12-01T10:00:00+00:00",
    created_by: null,
    updated_by: null,
    contact_count: 0,
    open_deal_count: 0,
    open_value_cents: 0,
  };
  const calls = mockFetch({ "GET /organizations": () => (fail ? jsonResponse(500, {}) : [row]) });
  const { queryClient } = renderWithProviders(<OrganizationsPage />);
  expect(await screen.findByText("Northwind Traders")).toBeInTheDocument();

  fail = true;
  await act(() => queryClient.refetchQueries());
  expect(calls).toHaveLength(2);
  expect(queryClient.getQueryCache().getAll()[0].state.status).toBe("error");
  // Let TanStack Query pass the error to the page; it notifies on a timer.
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  expect(screen.getByText("Northwind Traders")).toBeInTheDocument();
  expect(screen.queryByText("Couldn't load organizations.")).not.toBeInTheDocument();
});

function listItem(extra: Partial<OrganizationListItem> = {}): OrganizationListItem {
  return {
    id: 1,
    name: "Northwind Traders",
    website: null,
    industry: null,
    notes: null,
    created_at: "",
    updated_at: "",
    created_by: null,
    updated_by: null,
    contact_count: 0,
    open_deal_count: 0,
    open_value_cents: 0,
    ...extra,
  };
}

const brightwater = listItem({
  id: 2,
  name: "Brightwater Analytics",
  website: "brightwater.io",
  industry: "Analytics",
  contact_count: 3,
  open_deal_count: 2,
  open_value_cents: 2_000_000,
});
const halcyon = listItem({
  id: 3,
  name: "Halcyon Health",
  website: "https://halcyon.health",
  industry: "Healthcare",
});
const northwind = listItem({ id: 4, name: "Northwind Traders" });

function renderOrganizations(handlers: Record<string, (body: unknown) => unknown> = {}) {
  const calls = mockFetch({
    "GET /organizations": () => [brightwater, halcyon, northwind],
    ...handlers,
  });
  renderWithProviders(<OrganizationsPage />);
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

test("each row links to the organization and opens its website in a new tab", async () => {
  renderOrganizations();
  expect(await screen.findByRole("link", { name: "Brightwater Analytics" })).toHaveAttribute(
    "href",
    "/organizations/2",
  );
  const row = rowFor("Brightwater Analytics");
  const website = within(row).getByRole("link", { name: "brightwater.io" });
  expect(website).toHaveAttribute("href", "https://brightwater.io");
  expect(website).toHaveAttribute("target", "_blank");
  expect(within(row).getByText("Analytics")).toBeInTheDocument();
  expect(within(row).getByText("$20,000")).toBeInTheDocument();
  expect(
    within(rowFor("Halcyon Health")).getByRole("link", { name: "https://halcyon.health" }),
  ).toHaveAttribute("href", "https://halcyon.health");
  expect(within(rowFor("Northwind Traders")).getAllByRole("link")).toHaveLength(1);
});

test("websiteHref adds https:// only when the address has no scheme", () => {
  expect(websiteHref("company.com")).toBe("https://company.com");
  expect(websiteHref("http://company.com")).toBe("http://company.com");
  expect(websiteHref("HTTPS://company.com")).toBe("HTTPS://company.com");
});

test.each([
  ["Industry", 1, ["Analytics", "Healthcare", ""]],
  ["Website", 2, ["brightwater.io", "https://halcyon.health", ""]],
])("sorting by %s puts organizations without one last", async (heading, column, expected) => {
  renderOrganizations();
  await screen.findByRole("link", { name: "Brightwater Analytics" });
  const header = screen.getByRole("columnheader", { name: new RegExp(heading) });
  await userEvent.click(within(header).getByRole("button"));
  expect(columnValues(column)).toEqual(expected);
});

test("searching matches the industry and website as well as the name", async () => {
  renderOrganizations();
  const search = await screen.findByRole("searchbox", { name: "Search organizations" });
  await userEvent.type(search, "healthcare");
  expect(columnValues(0)).toEqual(["Halcyon Health"]);
  await userEvent.clear(search);
  await userEvent.type(search, "brightwater.io");
  expect(columnValues(0)).toEqual(["Brightwater Analytics"]);
});

test("New organization opens an empty form", async () => {
  renderOrganizations();
  await screen.findByRole("link", { name: "Brightwater Analytics" });
  await userEvent.click(screen.getByRole("button", { name: "New organization" }));
  const form = await screen.findByRole("dialog", { name: "New organization" });
  expect(within(form).getByRole("textbox", { name: /Name/ })).toHaveValue("");
  await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Edit in a row's menu opens that organization's form", async () => {
  renderOrganizations();
  await chooseRowAction("Halcyon Health", "Edit");
  const form = await screen.findByRole("dialog", { name: "Edit organization" });
  expect(within(form).getByRole("textbox", { name: /Name/ })).toHaveValue("Halcyon Health");
});

test("Delete in a row's menu asks first, then deletes the organization and refreshes the list", async () => {
  let rows = [brightwater, halcyon, northwind];
  const calls = renderOrganizations({
    "GET /organizations": () => rows,
    "GET /organizations/4/delete-impact": () => ({ contacts: 0, deals: 0 }),
    "DELETE /organizations/4": () => {
      rows = [brightwater, halcyon];
      return new Response(null, { status: 204 });
    },
  });
  await chooseRowAction("Northwind Traders", "Delete");
  const confirm = await screen.findByRole("alertdialog", { name: "Delete Northwind Traders?" });
  await within(confirm).findByText("This can't be undone.");
  await userEvent.click(within(confirm).getByRole("button", { name: "Delete organization" }));

  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  await waitFor(() =>
    expect(screen.queryByRole("link", { name: "Northwind Traders" })).not.toBeInTheDocument(),
  );
  expect(calls.some((call) => call.method === "DELETE" && call.path === "/organizations/4")).toBe(
    true,
  );
});

test("with no organizations yet, it says so and offers to add one", async () => {
  renderOrganizations({ "GET /organizations": () => [] });
  expect(
    await screen.findByText(
      "No organizations yet. Add your first organization to keep track of who you sell to.",
    ),
  ).toBeVisible();
  const addButtons = screen.getAllByRole("button", { name: "New organization" });
  await userEvent.click(addButtons[addButtons.length - 1]);
  expect(await screen.findByRole("dialog", { name: "New organization" })).toBeInTheDocument();
});

test("if the organizations can't load, Try again loads them", async () => {
  let fail = true;
  renderOrganizations({
    "GET /organizations": () => (fail ? jsonResponse(500, {}) : [brightwater]),
  });
  expect(await screen.findByText("Couldn't load organizations.")).toBeInTheDocument();
  fail = false;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("link", { name: "Brightwater Analytics" })).toBeInTheDocument();
});
