import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { activity, MARIA, SAM } from "../../test/factories";
import { renderWithProviders } from "../../test/render";
import { RecentActivity } from "./RecentActivity";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-01T12:00:00"));
});

afterEach(() => vi.useRealTimers());

test("each entry shows its kind, description and how long ago it happened", () => {
  renderWithProviders(
    <RecentActivity
      entries={[
        activity({
          kind: "email",
          description: "Sent the proposal",
          occurred_at: "2026-12-01T10:00:00",
        }),
        activity({
          kind: "note",
          description: "Prefers mornings",
          occurred_at: "2026-11-28T09:30:00",
        }),
      ]}
    />,
  );
  const [email, note] = screen.getAllByRole("listitem");
  expect(email).toHaveTextContent("Email");
  expect(email).toHaveTextContent("Sent the proposal");
  const emailTime = within(email).getByText("2 hours ago");
  expect(emailTime).toHaveAttribute("title", "1 Dec 2026, 10:00");
  expect(note).toHaveTextContent("Note");
  expect(within(note).getByText("3 days ago")).toBeInTheDocument();
});

test("an entry links to its deal, or else to its contact", () => {
  renderWithProviders(
    <RecentActivity
      entries={[
        activity({
          deal: { id: 7, name: "Clinic rollout" },
          contact: { id: 3, name: "Maria Lopez" },
        }),
        activity({ deal: null, contact: { id: 3, name: "Maria Lopez" } }),
      ]}
    />,
  );
  expect(screen.getByRole("link", { name: "Clinic rollout" })).toHaveAttribute("href", "/deals/7");
  expect(screen.getAllByRole("link", { name: "Maria Lopez" })).toHaveLength(1);
  expect(screen.getByRole("link", { name: "Maria Lopez" })).toHaveAttribute("href", "/contacts/3");
});

test("an entry with neither a deal nor a contact has no link", () => {
  renderWithProviders(
    <RecentActivity
      entries={[
        activity({
          kind: "stage_change",
          is_system: true,
          deal: null,
          contact: null,
          description: "Moved to Won",
        }),
      ]}
    />,
  );
  expect(screen.getByRole("listitem")).toHaveTextContent("Stage change");
  expect(screen.getByText("Moved to Won")).toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

test("each entry names who added it after its link, or alone, system entries too (DASH-5, WHO-1)", () => {
  renderWithProviders(
    <RecentActivity
      entries={[
        activity({ deal: { id: 7, name: "Clinic rollout" }, created_by: MARIA }),
        activity({
          kind: "stage_change",
          is_system: true,
          deal: null,
          contact: null,
          description: "Moved to Won",
          created_by: SAM,
        }),
      ]}
    />,
  );
  const [linked, alone] = screen.getAllByRole("listitem");
  expect(
    within(linked).getByRole("link", { name: "Clinic rollout" }).parentElement,
  ).toHaveTextContent(/^Clinic rollout · Maria Lopez$/);
  expect(within(alone).getByText("Sam Lee")).toBeInTheDocument();
  expect(alone).not.toHaveTextContent("·");
});

test("sample entries show no name (WHO-2)", () => {
  renderWithProviders(
    <RecentActivity entries={[activity({ contact: { id: 3, name: "Maria Lopez" } })]} />,
  );
  expect(screen.getByRole("link", { name: "Maria Lopez" }).parentElement).toHaveTextContent(
    /^Maria Lopez$/,
  );
  expect(screen.getByRole("listitem")).not.toHaveTextContent("·");
});

test("with nothing logged it shows the empty state", () => {
  renderWithProviders(<RecentActivity entries={[]} />);
  expect(
    screen.getByText("Nothing logged yet. Log a call, email or note on a contact or deal."),
  ).toBeInTheDocument();
  expect(screen.queryByRole("listitem")).not.toBeInTheDocument();
});
