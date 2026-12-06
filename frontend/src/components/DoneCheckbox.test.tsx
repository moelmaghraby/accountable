import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Activity } from "../api/types";
import { activity } from "../test/factories";
import { jsonResponse, mockFetch, renderWithProviders } from "../test/render";
import { useToggleDone } from "./DoneCheckbox";

// The box only changes when the refresh lands, so the entry here stays not done.
function Harness({ entry }: { entry: Activity }) {
  const toggle = useToggleDone();
  return <button onClick={() => toggle(entry, true)}>Tick</button>;
}

test("a second tick before the box changes sends nothing", async () => {
  const entry = activity({ id: 5, follow_up_date: "2026-12-05" });
  const calls = mockFetch({ "PATCH /activities/5": () => ({ ...entry, follow_up_done: true }) });
  renderWithProviders(<Harness entry={entry} />);
  await userEvent.click(screen.getByRole("button", { name: "Tick" }));
  await userEvent.click(screen.getByRole("button", { name: "Tick" }));
  await waitFor(() => expect(calls.filter((c) => c.method === "PATCH")).toHaveLength(1));
});

test("after a failed save, ticking again tries again", async () => {
  const entry = activity({ id: 6, follow_up_date: "2026-12-05" });
  const calls = mockFetch({ "PATCH /activities/6": () => jsonResponse(500, {}) });
  renderWithProviders(<Harness entry={entry} />);
  await userEvent.click(screen.getByRole("button", { name: "Tick" }));
  await waitFor(() => expect(calls).toHaveLength(1));
  await new Promise((resolve) => setTimeout(resolve, 0));
  await userEvent.click(screen.getByRole("button", { name: "Tick" }));
  await waitFor(() => expect(calls.filter((c) => c.method === "PATCH")).toHaveLength(2));
});
