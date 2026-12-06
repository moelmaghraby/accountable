import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import type { Dashboard } from "../../api/types";
import { activity } from "../../test/factories";
import { jsonResponse, mockFetch, renderWithProviders } from "../../test/render";
import { DashboardPage } from "./DashboardPage";

afterEach(() => vi.unstubAllGlobals());

const months = Array.from({ length: 12 }, (_, index) => ({
  month: `2026-${String(index + 1).padStart(2, "0")}-01`,
  revenue_cents: (index + 1) * 100_000,
  deals_won: 1,
}));

const dashboard: Dashboard = {
  today: "2026-12-02",
  headline: {
    open_pipeline_cents: 47_500_000,
    open_deal_count: 18,
    expected_cents: 16_800_000,
    expected_share: 0.354,
    won_this_month_cents: 1_200_000,
    won_this_month_count: 1,
    won_last_month_cents: 1_100_000,
    win_rate: 0.6,
    won_count: 6,
    lost_count: 4,
  },
  months,
  funnel: [
    { stage: "new", value_cents: 1_000_000, share: 1 },
    { stage: "won", value_cents: 400_000, share: 0.4 },
  ],
  pipeline_by_stage: [
    { stage: "new", value_cents: 1_000_000, count: 2, share: 1, expected_cents: 100_000 },
  ],
  recent_activity: [activity({ description: "Called about the renewal" })],
  follow_ups: {
    overdue: [activity({ description: "Send the contract", follow_up_date: "2026-11-30" })],
    upcoming: [],
  },
};

function setup(load: () => unknown = () => dashboard) {
  const calls = mockFetch({
    "GET /dashboard": load,
    "GET /organizations": () => [],
    "GET /contacts": () => [],
  });
  renderWithProviders(<DashboardPage />);
  return calls;
}

test("shows today's date, the headline figures and every panel once the dashboard loads", async () => {
  setup();
  expect(screen.getByText("Loading the dashboard.")).toBeInTheDocument();
  expect(await screen.findByText("Wednesday 2 December 2026")).toBeInTheDocument();
  expect(document.title).toBe("Dashboard · Accountable");
  expect(screen.getByRole("heading", { level: 1, name: "Dashboard" })).toBeInTheDocument();
  expect(screen.getByText("Open pipeline", { selector: "dt" })).toBeInTheDocument();
  for (const panel of [
    "Revenue won",
    "Pipeline by stage",
    "Deals won by month",
    "Sales funnel",
    "Follow-ups",
    "Recent activity",
  ]) {
    expect(screen.getByRole("region", { name: panel })).toBeInTheDocument();
  }
  expect(screen.getByText("Called about the renewal")).toBeInTheDocument();
  expect(screen.getByText("Send the contract")).toBeInTheDocument();
  expect(screen.queryByText("Loading the dashboard.")).not.toBeInTheDocument();
});

test("if the dashboard can't load, Try again loads it", async () => {
  let failing = true;
  const calls = setup(() => (failing ? jsonResponse(500, { detail: "Server error" }) : dashboard));
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("Couldn't load the dashboard.");
  failing = false;
  await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Wednesday 2 December 2026")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(calls.filter((call) => call.path === "/dashboard")).toHaveLength(2);
});

test("New deal at the top opens the deal form", async () => {
  setup();
  await screen.findByText("Wednesday 2 December 2026");
  await userEvent.click(screen.getByRole("button", { name: "New deal" }));
  expect(await screen.findByRole("dialog", { name: "New deal" })).toBeInTheDocument();
});

test("with no open deals, New deal in the pipeline panel opens the deal form too", async () => {
  setup(() => ({
    ...dashboard,
    pipeline_by_stage: [{ stage: "new", value_cents: 0, count: 0, share: null, expected_cents: 0 }],
  }));
  const pipeline = await screen.findByRole("region", { name: "Pipeline by stage" });
  await userEvent.click(within(pipeline).getByRole("button", { name: "New deal" }));
  expect(await screen.findByRole("dialog", { name: "New deal" })).toBeInTheDocument();
});
