import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { vi } from "vitest";
import type { Activity } from "../api/types";
import { activity, MARIA, SAM } from "../test/factories";
import { mockFetch, renderWithProviders } from "../test/render";
import { Timeline, TimelinePanel } from "./Timeline";

function renderTimeline(
  entries = [activity()],
  extra: Partial<Parameters<typeof Timeline>[0]> = {},
) {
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
  renderTimeline([
    activity({
      contact_id: null,
      contact: null,
      deal_id: 7,
      deal: { id: 7, name: "Fleet upgrade" },
    }),
  ]);
  expect(screen.getByRole("link", { name: "Fleet upgrade" })).toHaveAttribute("href", "/deals/7");
});

test("an entry names who added it after the linked deal (ACT-2, WHO-1)", () => {
  renderTimeline([
    activity({
      contact_id: null,
      contact: null,
      deal_id: 7,
      deal: { id: 7, name: "Fleet upgrade" },
      created_by: MARIA,
      updated_by: MARIA,
    }),
  ]);
  const link = screen.getByRole("link", { name: "Fleet upgrade" });
  const source = link.parentElement;
  expect(source).toHaveTextContent(/^Fleet upgrade · Maria Lopez$/);
  expect(within(screen.getByRole("listitem")).getByText("Maria Lopez")).toBeVisible();
});

test("with no linked deal, an entry shows the name alone (ACT-2)", () => {
  renderTimeline(
    [
      activity({ description: "Called about the renewal", created_by: SAM }),
      activity({
        deal_id: 7,
        deal: { id: 7, name: "Fleet upgrade" },
        description: "Sent the contract",
        created_by: SAM,
      }),
    ],
    { showDealLinks: false },
  );
  const [own, fromDeal] = screen.getAllByRole("listitem");
  expect(within(own).getByText("Sam Lee")).toBeInTheDocument();
  expect(own).not.toHaveTextContent("·");
  expect(within(fromDeal).queryByRole("link", { name: "Fleet upgrade" })).not.toBeInTheDocument();
  expect(fromDeal).toHaveTextContent(/Sent the contract\s*Sam Lee/);
});

test("system entries name who made the change too (WHO-1)", () => {
  renderTimeline([
    activity({
      kind: "stage_change",
      is_system: true,
      description: "Moved from Proposal to Negotiation",
      created_by: MARIA,
    }),
  ]);
  expect(within(screen.getByRole("listitem")).getByText("Maria Lopez")).toBeInTheDocument();
});

test("sample entries show no name (WHO-2)", () => {
  renderTimeline([
    activity({ description: "From the sample data" }),
    activity({
      description: "Sample entry on a deal",
      deal_id: 7,
      deal: { id: 7, name: "Fleet upgrade" },
    }),
  ]);
  const [own, fromDeal] = screen.getAllByRole("listitem");
  expect(own).toHaveTextContent(/^Call\s*From the sample data/);
  expect(own).not.toHaveTextContent("·");
  expect(screen.getByRole("link", { name: "Fleet upgrade" }).parentElement).toHaveTextContent(
    /^Fleet upgrade$/,
  );
  expect(fromDeal).not.toHaveTextContent("·");
});

test("system entries have no actions; user entries do", () => {
  renderTimeline([
    activity({
      kind: "stage_change",
      is_system: true,
      description: "Moved from Proposal to Negotiation",
    }),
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
  expect(
    screen.getByText("Nothing logged yet. Log a call, email or note to keep track."),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
  expect(onLog).toHaveBeenCalled();
});

test("a timeline that couldn't load says so and offers to try again", async () => {
  const onRetry = vi.fn();
  renderWithProviders(
    <TimelinePanel
      entries={undefined}
      parent={{ deal_id: 1 }}
      error={new Error("down")}
      onRetry={onRetry}
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load the timeline.");
  expect(screen.queryByText("Loading the timeline.")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(onRetry).toHaveBeenCalled();
});

test("on a deal's own timeline, entries don't link back to the deal", () => {
  renderTimeline([activity({ deal_id: 7, deal: { id: 7, name: "Fleet upgrade" } })], {
    showDealLinks: false,
  });
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

test("a user entry's menu edits or deletes it", async () => {
  const entry = activity({ kind: "call", occurred_at: "2026-12-01T10:00:00+00:00" });
  const { onEdit, onDelete } = renderTimeline([entry]);
  await userEvent.click(screen.getByRole("button", { name: "Actions for call from 1 Dec 2026" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
  expect(onEdit).toHaveBeenCalledWith(entry);
  await userEvent.click(screen.getByRole("button", { name: "Actions for call from 1 Dec 2026" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  expect(onDelete).toHaveBeenCalledWith(entry);
});

function renderPanel(entries: Activity[] | undefined, extra = {}) {
  return renderWithProviders(
    <>
      <TimelinePanel entries={entries} parent={{ contact_id: 1 }} {...extra} />
      <Toaster />
    </>,
  );
}

async function chooseFromMenu(entryName: string, item: "Edit" | "Delete") {
  await userEvent.click(screen.getByRole("button", { name: `Actions for ${entryName}` }));
  await userEvent.click(await screen.findByRole("menuitem", { name: item }));
}

test("while the timeline loads, the panel says so", () => {
  renderPanel(undefined);
  expect(screen.getByRole("region", { name: "Timeline" })).toHaveTextContent(
    "Loading the timeline.",
  );
});

test("a timeline that couldn't load and can't be retried offers no button", () => {
  renderPanel(undefined, { error: new Error("down") });
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load the timeline.");
  expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
});

test("Log activity opens a new activity form, from the header or the empty state", async () => {
  renderPanel([]);
  const [headerButton, emptyStateButton] = screen.getAllByRole("button", { name: "Log activity" });
  await userEvent.click(headerButton);
  expect(await screen.findByRole("dialog", { name: "Log activity" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await userEvent.click(emptyStateButton);
  expect(await screen.findByRole("dialog", { name: "Log activity" })).toBeInTheDocument();
});

test("editing from an entry's menu opens its form, and closing returns focus to the menu", async () => {
  renderPanel([activity({ kind: "email", description: "Sent the proposal" })]);
  await chooseFromMenu("email from 1 Dec 2026", "Edit");
  expect(await screen.findByRole("dialog", { name: "Edit activity" })).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: /Description/ })).toHaveValue("Sent the proposal");
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByRole("button", { name: "Actions for email from 1 Dec 2026" })).toHaveFocus();
});

test("deleting from an entry's menu asks first, then deletes it", async () => {
  const entry = activity({ id: 77, kind: "note" });
  const calls = mockFetch({ "DELETE /activities/77": () => new Response(null, { status: 204 }) });
  renderPanel([entry]);
  await chooseFromMenu("note from 1 Dec 2026", "Delete");
  const confirm = await screen.findByRole("alertdialog", {
    name: "Delete this note from 1 Dec 2026?",
  });
  await userEvent.click(within(confirm).getByRole("button", { name: "Delete activity" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(calls).toContainEqual({ method: "DELETE", path: "/activities/77", body: undefined });
  expect(await screen.findByText("Activity deleted")).toBeInTheDocument();
});

test("ticking Done on the panel saves the follow-up", async () => {
  const entry = activity({ id: 78, follow_up_date: "2026-12-05" });
  const calls = mockFetch({ "PATCH /activities/78": () => ({ ...entry, follow_up_done: true }) });
  renderPanel([entry]);
  await userEvent.click(screen.getByRole("checkbox", { name: "Done" }));
  await waitFor(() =>
    expect(calls).toContainEqual({
      method: "PATCH",
      path: "/activities/78",
      body: { follow_up_done: true },
    }),
  );
});
