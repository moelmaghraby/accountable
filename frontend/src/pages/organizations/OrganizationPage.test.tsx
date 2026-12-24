import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { OrganizationDetail } from "../../api/types";
import { MARIA, SAM } from "../../test/factories";
import { jsonResponse, mockFetch, renderWithProviders } from "../../test/render";
import { OrganizationPage } from "./OrganizationPage";

function organizationDetail(extra: Partial<OrganizationDetail> = {}): OrganizationDetail {
  return {
    id: 1,
    name: "Brightwater Analytics",
    website: null,
    industry: null,
    notes: null,
    created_at: "2026-12-03T10:00:00+00:00",
    updated_at: "2026-12-03T10:00:00+00:00",
    created_by: null,
    updated_by: null,
    contact_count: 0,
    open_deal_count: 0,
    open_value_cents: 0,
    won_value_cents: 0,
    contacts: [],
    deals: [],
    ...extra,
  };
}

const brightwater = organizationDetail({
  website: "brightwater.io",
  industry: "Analytics",
  notes: "Met at the summit.",
  open_value_cents: 2_000_000,
  won_value_cents: 400_000,
  contacts: [
    { id: 5, name: "Maria Lopez", job_title: "Head of Operations", status: "customer" },
    { id: 6, name: "James Whitaker", job_title: null, status: "lead" },
  ],
  deals: [
    {
      id: 31,
      name: "Brightwater renewal",
      stage: "proposal",
      value_cents: 1_250_000,
      probability: 50,
      close_date: null,
      is_late: false,
    },
  ],
});

const organizationOptions = [{ id: 1, name: "Brightwater Analytics" }];

function renderOrganization(
  handlers: Record<string, (body: unknown) => unknown>,
  route = "/organizations/1",
) {
  const calls = mockFetch(handlers);
  renderWithProviders(<OrganizationPage />, { route, path: "/organizations/:id" });
  return calls;
}

function detail(label: string) {
  const term = screen.getByText(label, { selector: "dt" });
  const value = term.nextElementSibling;
  if (!(value instanceof HTMLElement)) throw new Error(`No value for ${label}`);
  return value;
}

test("shows the organization's figures, details, contacts and deals (ORG-2)", async () => {
  renderOrganization({ "GET /organizations/1": () => brightwater });
  expect(await screen.findByRole("heading", { name: "Brightwater Analytics" })).toBeInTheDocument();
  expect(document.title).toBe("Brightwater Analytics · Accountable");
  expect(screen.getByText("Open pipeline")).toBeInTheDocument();
  expect(screen.getByText("$20,000")).toBeInTheDocument();
  expect(screen.getByText("$4,000")).toBeInTheDocument();
  expect(detail("Industry")).toHaveTextContent("Analytics");
  expect(within(detail("Website")).getByRole("link", { name: "brightwater.io" })).toHaveAttribute(
    "href",
    "https://brightwater.io",
  );
  expect(detail("Notes")).toHaveTextContent("Met at the summit.");

  expect(screen.getByText("Contacts (2)")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Maria Lopez" })).toHaveAttribute("href", "/contacts/5");
  expect(screen.getByText("Head of Operations")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "James Whitaker" })).toHaveAttribute(
    "href",
    "/contacts/6",
  );
  expect(screen.getByText("Customer")).toBeInTheDocument();

  expect(screen.getByText("Deals (1)")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Brightwater renewal" })).toHaveAttribute(
    "href",
    "/deals/31",
  );
});

test("an organization with nothing set says so, and has no contacts or deals yet", async () => {
  renderOrganization({ "GET /organizations/1": () => organizationDetail() });
  await screen.findByRole("heading", { name: "Brightwater Analytics" });
  for (const label of ["Industry", "Website", "Notes"]) {
    expect(detail(label)).toHaveTextContent("Not set");
  }
  expect(
    screen.getByText("No contacts at Brightwater Analytics yet. Add the people you talk to there."),
  ).toBeVisible();
  expect(
    screen.getByText("No deals with Brightwater Analytics yet. Add a deal to start tracking it."),
  ).toBeVisible();
});

test("its details end with who added it and who last changed it (ORG-2, WHO-1)", async () => {
  renderOrganization({
    "GET /organizations/1": () =>
      organizationDetail({
        created_by: MARIA,
        updated_by: SAM,
        updated_at: "2026-12-05T11:30:00+00:00",
      }),
  });
  const heading = await screen.findByRole("heading", { name: "Brightwater Analytics" });
  const details = heading.closest("section");
  expect(details?.lastElementChild).toHaveTextContent(
    /^Added by Maria Lopez on 3 Dec 2026\s*Last changed by Sam Lee on 5 Dec 2026$/,
  );
});

test("sample data says when it was added, with no name (WHO-2)", async () => {
  renderOrganization({ "GET /organizations/1": () => organizationDetail() });
  const heading = await screen.findByRole("heading", { name: "Brightwater Analytics" });
  expect(heading.closest("section")?.lastElementChild).toHaveTextContent(/^Added on 3 Dec 2026$/);
});

test("an organization that doesn't exist shows Not found", async () => {
  renderOrganization({
    "GET /organizations/1": () => jsonResponse(404, { detail: "Not found" }),
  });
  expect(await screen.findByRole("heading", { name: "Not found" })).toBeInTheDocument();
});

test("an address that isn't an organization number shows Not found without asking the server", () => {
  const calls = renderOrganization({}, "/organizations/brightwater");
  expect(screen.getByRole("heading", { name: "Not found" })).toBeInTheDocument();
  expect(calls).toEqual([]);
});

test("if the organization can't load, Try again loads it", async () => {
  let fail = true;
  renderOrganization({
    "GET /organizations/1": () => (fail ? jsonResponse(500, {}) : brightwater),
  });
  expect(await screen.findByText("Couldn't load this organization.")).toBeInTheDocument();
  fail = false;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Brightwater Analytics" })).toBeInTheDocument();
});

test("Edit opens the organization's form, filled in", async () => {
  renderOrganization({
    "GET /organizations/1": () => brightwater,
    "GET /organizations": () => organizationOptions,
  });
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  const form = await screen.findByRole("dialog", { name: "Edit organization" });
  expect(within(form).getByRole("textbox", { name: /Website/ })).toHaveValue("brightwater.io");
  await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("New contact opens a contact at this organization", async () => {
  renderOrganization({
    "GET /organizations/1": () => brightwater,
    "GET /organizations": () => organizationOptions,
  });
  await userEvent.click(await screen.findByRole("button", { name: "New contact" }));
  const form = await screen.findByRole("dialog", { name: "New contact" });
  await waitFor(() =>
    expect(within(form).getByRole("button", { name: /Organization/ })).toHaveTextContent(
      "Brightwater Analytics",
    ),
  );
  await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("New deal opens a deal with this organization", async () => {
  renderOrganization({
    "GET /organizations/1": () => brightwater,
    "GET /organizations": () => organizationOptions,
    "GET /contacts": () => [],
  });
  await userEvent.click(await screen.findByRole("button", { name: "New deal" }));
  const form = await screen.findByRole("dialog", { name: "New deal" });
  await waitFor(() =>
    expect(within(form).getByRole("button", { name: /Organization/ })).toHaveTextContent(
      "Brightwater Analytics",
    ),
  );
  await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("deleting the organization asks first, then goes back to the organizations list (DEL-2)", async () => {
  const calls = renderOrganization({
    "GET /organizations/1": () => brightwater,
    "GET /organizations/1/delete-impact": () => ({ contacts: 2, deals: 1 }),
    "DELETE /organizations/1": () => new Response(null, { status: 204 }),
  });
  await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
  const confirm = await screen.findByRole("alertdialog", {
    name: "Delete Brightwater Analytics?",
  });
  expect(await within(confirm).findByText(/Its 2 contacts and 1 deal will be kept/)).toBeVisible();
  await userEvent.click(within(confirm).getByRole("button", { name: "Delete organization" }));

  await waitFor(() => expect(screen.getByTestId("location").textContent).toBe("/organizations"));
  expect(calls.some((call) => call.method === "DELETE" && call.path === "/organizations/1")).toBe(
    true,
  );
});
