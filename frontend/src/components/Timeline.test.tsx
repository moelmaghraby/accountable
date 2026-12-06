import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { activity } from "../test/factories";
import { renderWithProviders } from "../test/render";
import { Timeline, TimelinePanel } from "./Timeline";

function renderTimeline(entries = [activity()], extra: Partial<Parameters<typeof Timeline>[0]> = {}) {
  const handlers = { onLog: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onToggleDone: vi.fn() };
  renderWithProviders(<Timeline entries={entries} showDealLinks {...handlers} {...extra} />);
  return handlers;
}

test("entries keep the newest-first order they come in", () => {
  renderTimeline([
    activity({ description: "Newest", occurred_at: "2026-12-02T10:00:00+00:00" }),
    activity({ description: "Older", occurred_at: "2026-11-02T10:00:00+00:00" }),
  ]);
  const items = screen.getAllByRole("listitem");
  expect(items[0]).toHaveTextContent("Newest");
  expect(items[1]).toHaveTextContent("Older");
});

test("a deal entry on a contact's timeline links to the deal", () => {
  renderTimeline([activity({ contact_id: null, contact: null, deal_id: 7, deal: { id: 7, name: "Fleet upgrade" } })]);
  expect(screen.getByRole("link", { name: "Fleet upgrade" })).toHaveAttribute("href", "/deals/7");
});

test("system entries have no actions; user entries do", () => {
  renderTimeline([
    activity({ kind: "stage_change", is_system: true, description: "Moved from Proposal to Negotiation" }),
    activity({ kind: "email", description: "Sent the proposal" }),
  ]);
  const [system, user] = screen.getAllByRole("listitem");
  expect(within(system).queryByRole("button")).not.toBeInTheDocument();
  expect(within(user).getByRole("button", { name: /Actions for email/ })).toBeInTheDocument();
  expect(within(system).getByText("Stage change")).toBeInTheDocument(); // the type, as text
});

test("a follow-up shows its date and a Done checkbox", async () => {
  const entry = activity({ follow_up_date: "2026-12-05" });
  const { onToggleDone } = renderTimeline([entry]);
  expect(screen.getByText("5 Dec 2026")).toBeInTheDocument();
  const done = screen.getByRole("checkbox", { name: "Done" });
  expect(done).not.toBeChecked();
  await userEvent.click(done);
  expect(onToggleDone).toHaveBeenCalledWith(entry, true);
});

test("with no entries, it shows the empty state", async () => {
  const { onLog } = renderTimeline([]);
  expect(screen.getByText("Nothing logged yet. Log a call, email or note to keep track.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
  expect(onLog).toHaveBeenCalled();
});

test("a timeline that couldn't load says so and offers to try again", async () => {
  const onRetry = vi.fn();
  renderWithProviders(<TimelinePanel entries={undefined} parent={{ deal_id: 1 }} error={new Error("down")} onRetry={onRetry} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load the timeline.");
  expect(screen.queryByText("Loading the timeline.")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(onRetry).toHaveBeenCalled();
});
