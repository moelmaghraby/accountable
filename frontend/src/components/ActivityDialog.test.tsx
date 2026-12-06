import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { afterEach, beforeEach, vi } from "vitest";
import { MESSAGES } from "../lib/validation";
import { activity } from "../test/factories";
import { mockFetch, renderWithProviders } from "../test/render";
import { ActivityDialog, type ActivityParent } from "./ActivityDialog";
import type { Activity } from "../api/types";

beforeEach(() => {
  // Only the clock: a new activity's "When it happened" starts at now.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 3, 14, 30));
});

afterEach(() => vi.useRealTimers());

function renderDialog(parent: ActivityParent, existing?: Activity) {
  const onOpenChange = vi.fn();
  renderWithProviders(
    <>
      <ActivityDialog open onOpenChange={onOpenChange} parent={parent} activity={existing} />
      <Toaster />
    </>,
  );
  return { onOpenChange };
}

test("logging an activity saves it on its parent record", async () => {
  const calls = mockFetch({ "POST /activities": () => activity() });
  const { onOpenChange } = renderDialog({ deal_id: 12 });
  expect(screen.getByRole("dialog", { name: "Log activity" })).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Note" })).toBeChecked();
  expect(screen.getByLabelText(/When it happened/)).toHaveValue("2026-12-03T14:30");

  await userEvent.click(screen.getByRole("radio", { name: "Call" }));
  await userEvent.type(screen.getByRole("textbox", { name: /Description/ }), "Talked pricing");
  await userEvent.type(screen.getByLabelText("Follow-up date"), "2026-12-10");
  await userEvent.click(screen.getByRole("button", { name: "Log activity" }));

  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  expect(calls).toContainEqual({
    method: "POST",
    path: "/activities",
    body: {
      kind: "call",
      description: "Talked pricing",
      occurred_at: "2026-12-03T14:30",
      follow_up_date: "2026-12-10",
      deal_id: 12,
    },
  });
  expect(await screen.findByText("Activity logged")).toBeInTheDocument();
});

test("an activity needs a description", async () => {
  const calls = mockFetch({});
  renderDialog({ contact_id: 3 });
  await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
  expect(await screen.findByText(MESSAGES.description)).toBeInTheDocument();
  expect(calls).toHaveLength(0);
});

test("editing an activity starts from its values and sends only what changed", async () => {
  const existing = activity({
    id: 44,
    kind: "email",
    description: "Sent the proposal",
    follow_up_date: "2026-12-07",
  });
  const calls = mockFetch({ "PATCH /activities/44": () => existing });
  const { onOpenChange } = renderDialog({ contact_id: 1 }, existing);
  expect(screen.getByRole("dialog", { name: "Edit activity" })).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Email" })).toBeChecked();
  expect(screen.getByLabelText("Follow-up date")).toHaveValue("2026-12-07");

  const description = screen.getByRole("textbox", { name: /Description/ });
  expect(description).toHaveValue("Sent the proposal");
  await userEvent.clear(description);
  await userEvent.type(description, "Sent the revised proposal");
  await userEvent.click(screen.getByRole("button", { name: "Save activity" }));

  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  expect(calls).toEqual([
    {
      method: "PATCH",
      path: "/activities/44",
      body: { description: "Sent the revised proposal" },
    },
  ]);
  expect(await screen.findByText("Activity saved")).toBeInTheDocument();
});

test("clearing the follow-up date removes it", async () => {
  const existing = activity({ id: 45, follow_up_date: "2026-12-07" });
  const calls = mockFetch({ "PATCH /activities/45": () => existing });
  renderDialog({ contact_id: 1 }, existing);
  await userEvent.clear(screen.getByLabelText("Follow-up date"));
  await userEvent.click(screen.getByRole("button", { name: "Save activity" }));
  await waitFor(() =>
    expect(calls).toEqual([
      { method: "PATCH", path: "/activities/45", body: { follow_up_date: null } },
    ]),
  );
});
