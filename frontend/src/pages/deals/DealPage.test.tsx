import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import type { Deal } from "../../api/types";
import { activity, deal, MARIA, SAM } from "../../test/factories";
import { jsonResponse, mockFetch, renderWithProviders } from "../../test/render";
import { DealPage } from "./DealPage";

const clinicRollout = deal("negotiation", {
  id: 5,
  name: "Clinic rollout",
  value_cents: 1_250_000,
  probability: 75,
  expected_cents: 937_500,
  close_date: "2026-11-15",
  is_late: true,
  organization_id: 2,
  organization_name: "Halcyon Health",
  main_contact_id: 12,
  main_contact_name: "Ruth Varga",
});

type Handlers = Parameters<typeof mockFetch>[0];

function renderDealPage(route: string, handlers: Handlers) {
  const calls = mockFetch(handlers);
  renderWithProviders(
    <>
      <Routes>
        <Route path="/deals/:id" element={<DealPage />} />
      </Routes>
      {/* Outside the deal's route, so its messages outlive a move to another page. */}
      <Toaster />
    </>,
    { route },
  );
  return calls;
}

function dealHandlers(found: Deal = clinicRollout, extra: Handlers = {}): Handlers {
  return {
    "GET /deals/5": () => found,
    "GET /deals/5/timeline": () => [
      activity({ deal_id: 5, description: "Walked through the pricing" }),
    ],
    ...extra,
  };
}

function detail(label: string) {
  const term = screen.getByText(label, { selector: "dt" });
  return term.nextElementSibling as HTMLElement;
}

test("shows the deal's figures, details and timeline", async () => {
  renderDealPage("/deals/5", dealHandlers());
  expect(await screen.findByRole("heading", { name: "Clinic rollout" })).toBeInTheDocument();
  expect(screen.getByText("$12,500")).toBeInTheDocument();
  expect(screen.getByText("$9,375")).toBeInTheDocument();
  expect(detail("Probability")).toHaveTextContent("75%");
  expect(detail("Close date")).toHaveTextContent("15 Nov 2026Late");
  expect(within(detail("Organization")).getByRole("link")).toHaveAttribute(
    "href",
    "/organizations/2",
  );
  expect(within(detail("Main contact")).getByRole("link", { name: "Ruth Varga" })).toHaveAttribute(
    "href",
    "/contacts/12",
  );
  expect(screen.getByRole("combobox", { name: "Stage" })).toHaveTextContent("Negotiation");
  expect(await screen.findByText("Walked through the pricing")).toBeInTheDocument();
  expect(document.title).toBe("Clinic rollout · Accountable");
});

test("details that aren't set say so", async () => {
  const bare = deal("new", { id: 5, name: "Bare deal" });
  renderDealPage("/deals/5", dealHandlers(bare));
  await screen.findByRole("heading", { name: "Bare deal" });
  for (const label of ["Close date", "Organization", "Main contact"]) {
    expect(detail(label)).toHaveTextContent("Not set");
  }
});

test("its details end with who added it and who last changed it, and its timeline names who added each entry (DEAL-3, WHO-1)", async () => {
  renderDealPage(
    "/deals/5",
    dealHandlers(
      {
        ...clinicRollout,
        created_by: SAM,
        updated_by: MARIA,
        updated_at: "2026-12-05T11:30:00+00:00",
      },
      {
        "GET /deals/5/timeline": () => [
          activity({
            kind: "stage_change",
            is_system: true,
            deal_id: 5,
            description: "Moved from Proposal to Negotiation",
            created_by: MARIA,
          }),
        ],
      },
    ),
  );
  const heading = await screen.findByRole("heading", { name: "Clinic rollout" });
  expect(heading.closest("section")?.lastElementChild).toHaveTextContent(
    /^Added by Sam Lee on 3 Dec 2026\s*Last changed by Maria Lopez on 5 Dec 2026$/,
  );
  const entry = (await screen.findByText("Moved from Proposal to Negotiation")).closest("li");
  expect(entry).not.toBeNull();
  expect(within(entry as HTMLElement).getByText("Maria Lopez")).toBeInTheDocument();
});

test("sample data says when it was added, with no name (WHO-2)", async () => {
  renderDealPage("/deals/5", dealHandlers());
  const heading = await screen.findByRole("heading", { name: "Clinic rollout" });
  expect(heading.closest("section")?.lastElementChild).toHaveTextContent(/^Added on 3 Dec 2026$/);
});

test("a deal that doesn't exist shows Not found", async () => {
  renderDealPage("/deals/5", {
    "GET /deals/5": () => jsonResponse(404, { detail: "Not found" }),
    "GET /deals/5/timeline": () => jsonResponse(404, { detail: "Not found" }),
  });
  expect(await screen.findByRole("heading", { name: "Not found" })).toBeInTheDocument();
});

test("an address that isn't a deal number shows Not found without asking the server", () => {
  const calls = renderDealPage("/deals/latest", {});
  expect(screen.getByRole("heading", { name: "Not found" })).toBeInTheDocument();
  expect(calls).toEqual([]);
});

test("a deal that couldn't load can be tried again", async () => {
  let attempts = 0;
  renderDealPage("/deals/5", {
    ...dealHandlers(),
    "GET /deals/5": () => {
      attempts += 1;
      return attempts === 1 ? jsonResponse(500, { detail: "Server error" }) : clinicRollout;
    },
  });
  expect(await screen.findByText("Couldn't load this deal.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Clinic rollout" })).toBeInTheDocument();
});

test("a timeline that couldn't load can be tried again", async () => {
  let attempts = 0;
  renderDealPage("/deals/5", {
    ...dealHandlers(),
    "GET /deals/5/timeline": () => {
      attempts += 1;
      return attempts === 1 ? jsonResponse(500, { detail: "Server error" }) : [];
    },
  });
  expect(await screen.findByText("Couldn't load the timeline.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(/Nothing logged yet/)).toBeInTheDocument();
});

test("Edit opens the deal's form with its values", async () => {
  renderDealPage(
    "/deals/5",
    dealHandlers(clinicRollout, {
      "GET /organizations": () => [{ id: 2, name: "Halcyon Health" }],
      "GET /contacts": () => [],
    }),
  );
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
  expect(within(dialog).getByRole("textbox", { name: /Name/ })).toHaveValue("Clinic rollout");
});

test("Delete asks first, then deletes the deal and goes to the deals list", async () => {
  const calls = renderDealPage(
    "/deals/5",
    dealHandlers(clinicRollout, {
      "GET /deals/5/delete-impact": () => ({ activities: 2 }),
      "DELETE /deals/5": () => new Response(null, { status: 204 }),
    }),
  );
  await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Delete Clinic rollout?" });
  expect(
    await within(dialog).findByText("Its 2 activities, including stage changes, will be deleted."),
  ).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete deal" }));
  expect(await screen.findByText("Deal deleted")).toBeInTheDocument();
  expect(screen.getByTestId("location")).toHaveTextContent(/^\/deals$/);
  expect(calls.some((call) => call.method === "DELETE" && call.path === "/deals/5")).toBe(true);
});

test("a failed delete stays on the deal and says so", async () => {
  renderDealPage(
    "/deals/5",
    dealHandlers(clinicRollout, {
      "GET /deals/5/delete-impact": () => ({ activities: 0 }),
      "DELETE /deals/5": () => jsonResponse(500, { detail: "Server error" }),
    }),
  );
  await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Delete Clinic rollout?" });
  await waitFor(() =>
    expect(within(dialog).getByRole("button", { name: "Delete deal" })).toHaveAttribute(
      "aria-disabled",
      "false",
    ),
  );
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete deal" }));
  expect(await screen.findByText("Couldn't delete the deal. Try again.")).toBeInTheDocument();
  expect(screen.getByTestId("location")).toHaveTextContent(/^\/deals\/5$/);
});
