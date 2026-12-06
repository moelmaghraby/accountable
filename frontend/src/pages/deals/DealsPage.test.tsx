import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { deal } from "../../test/factories";
import { jsonResponse, mockFetch, renderWithProviders } from "../../test/render";
import { DealsPage } from "./DealsPage";

const clinicRollout = deal("negotiation", {
  id: 5,
  name: "Clinic rollout",
  value_cents: 1_250_000,
  probability: 75,
  close_date: "2026-11-15",
  is_late: true,
  organization_id: 2,
  organization_name: "Halcyon Health",
  main_contact_id: 12,
  main_contact_name: "Ruth Varga",
});
const fleetUpgrade = deal("won", {
  id: 6,
  name: "Fleet upgrade",
  close_date: "2026-12-01",
  organization_id: 1,
  organization_name: "Brightwater Analytics",
  main_contact_id: 11,
  main_contact_name: "Ben Bright",
});
const pilotProject = deal("new", { id: 7, name: "Pilot project" });

type Handlers = Parameters<typeof mockFetch>[0];

function renderDealsPage(route = "/deals", handlers: Handlers = {}) {
  const calls = mockFetch({
    "GET /deals": () => [clinicRollout, fleetUpgrade, pilotProject],
    ...handlers,
  });
  renderWithProviders(
    <>
      <DealsPage />
      <Toaster />
    </>,
    { route },
  );
  return calls;
}

function rowFor(name: string) {
  return screen.getByRole("link", { name }).closest("tr") as HTMLElement;
}

/** The deal names in the table, top to bottom. */
function dealOrder() {
  const rows = within(screen.getByRole("table", { name: "Deals" }))
    .getAllByRole("row")
    .slice(1);
  return rows.map((row) => within(row).getAllByRole("link")[0].textContent);
}

async function chooseRowAction(name: string, action: "Edit" | "Delete") {
  await userEvent.click(await screen.findByRole("button", { name: `Actions for ${name}` }));
  await userEvent.click(await screen.findByRole("menuitem", { name: action }));
}

test("lists every deal with its organization, contact, stage, figures and close date", async () => {
  renderDealsPage();
  await screen.findByRole("table", { name: "Deals" });
  const row = rowFor("Clinic rollout");
  expect(within(row).getByRole("link", { name: "Clinic rollout" })).toHaveAttribute(
    "href",
    "/deals/5",
  );
  expect(within(row).getByRole("link", { name: "Halcyon Health" })).toHaveAttribute(
    "href",
    "/organizations/2",
  );
  expect(within(row).getByRole("link", { name: "Ruth Varga" })).toHaveAttribute(
    "href",
    "/contacts/12",
  );
  for (const text of ["Negotiation", "$12,500", "75%", "Late", "15 Nov 2026"]) {
    expect(within(row).getByText(text, { exact: false })).toBeInTheDocument();
  }
  expect(within(rowFor("Fleet upgrade")).queryByText("Late")).not.toBeInTheDocument();
  // A deal with only a name links nothing else.
  expect(within(rowFor("Pilot project")).getAllByRole("link")).toHaveLength(1);
  expect(document.title).toBe("Deals · Accountable");
});

test("deals are listed by close date, and sort by organization or main contact with blanks last", async () => {
  renderDealsPage();
  await screen.findByRole("table", { name: "Deals" });
  expect(dealOrder()).toEqual(["Clinic rollout", "Fleet upgrade", "Pilot project"]);
  await userEvent.click(screen.getByRole("button", { name: "Organization" }));
  expect(dealOrder()).toEqual(["Fleet upgrade", "Clinic rollout", "Pilot project"]);
  await userEvent.click(screen.getByRole("button", { name: "Main contact" }));
  expect(dealOrder()).toEqual(["Fleet upgrade", "Clinic rollout", "Pilot project"]);
  await userEvent.click(screen.getByRole("button", { name: "Main contact" }));
  expect(dealOrder()).toEqual(["Clinic rollout", "Fleet upgrade", "Pilot project"]);
});

test("the search also finds deals by organization", async () => {
  renderDealsPage();
  await userEvent.type(await screen.findByRole("searchbox", { name: "Search deals" }), "halcyon");
  expect(screen.getByRole("link", { name: "Clinic rollout" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Fleet upgrade" })).not.toBeInTheDocument();
});

test("a stage in the address shows only that stage, until the filter is cleared", async () => {
  renderDealsPage("/deals?stage=won");
  expect(await screen.findByRole("link", { name: "Fleet upgrade" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Clinic rollout" })).not.toBeInTheDocument();
  expect(screen.getByText("Stage: Won")).toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Clear the stage filter" }));
  expect(screen.getByRole("link", { name: "Clinic rollout" })).toBeInTheDocument();
  expect(screen.queryByText("Stage: Won")).not.toBeInTheDocument();
  expect(screen.getByTestId("location")).not.toHaveTextContent("stage=");
});

test("an unknown stage in the address is ignored", async () => {
  renderDealsPage("/deals?stage=archived");
  expect(await screen.findByRole("link", { name: "Clinic rollout" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Fleet upgrade" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Clear the stage filter" })).not.toBeInTheDocument();
});

test("with no deals yet, the page invites adding the first", async () => {
  renderDealsPage("/deals", {
    "GET /deals": () => [],
    "GET /organizations": () => [],
    "GET /contacts": () => [],
  });
  expect(await screen.findByText(/No deals yet/)).toBeInTheDocument();
  const buttons = screen.getAllByRole("button", { name: "New deal" });
  await userEvent.click(buttons[buttons.length - 1]);
  expect(await screen.findByRole("dialog", { name: "New deal" })).toBeInTheDocument();
});

test("deals that couldn't load can be tried again", async () => {
  let attempts = 0;
  renderDealsPage("/deals", {
    "GET /deals": () => {
      attempts += 1;
      return attempts === 1 ? jsonResponse(500, { detail: "Server error" }) : [fleetUpgrade];
    },
  });
  expect(await screen.findByText("Couldn't load deals.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("link", { name: "Fleet upgrade" })).toBeInTheDocument();
});

test("New deal opens an empty form, and closing it puts it away", async () => {
  renderDealsPage("/deals", { "GET /organizations": () => [], "GET /contacts": () => [] });
  await screen.findByRole("table", { name: "Deals" });
  await userEvent.click(screen.getByRole("button", { name: "New deal" }));
  const dialog = await screen.findByRole("dialog", { name: "New deal" });
  expect(within(dialog).getByRole("textbox", { name: /Name/ })).toHaveValue("");
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Edit in a row's menu opens that deal's form", async () => {
  renderDealsPage("/deals", { "GET /organizations": () => [], "GET /contacts": () => [] });
  await chooseRowAction("Fleet upgrade", "Edit");
  const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
  expect(within(dialog).getByRole("textbox", { name: /Name/ })).toHaveValue("Fleet upgrade");
});

test("Delete in a row's menu asks first, then deletes the deal", async () => {
  const calls = renderDealsPage("/deals", {
    "GET /deals/6/delete-impact": () => ({ activities: 0 }),
    "DELETE /deals/6": () => new Response(null, { status: 204 }),
  });
  await chooseRowAction("Fleet upgrade", "Delete");
  const dialog = await screen.findByRole("alertdialog", { name: "Delete Fleet upgrade?" });
  await waitFor(() =>
    expect(within(dialog).getByRole("button", { name: "Delete deal" })).toHaveAttribute(
      "aria-disabled",
      "false",
    ),
  );
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete deal" }));
  expect(await screen.findByText("Deal deleted")).toBeInTheDocument();
  expect(calls.some((call) => call.method === "DELETE" && call.path === "/deals/6")).toBe(true);
});
