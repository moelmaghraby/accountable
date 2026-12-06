import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { activity } from "../test/factories";
import { mockFetch, renderWithProviders } from "../test/render";
import { FollowUpList } from "./FollowUpList";

test("with nothing due, it says you're up to date", () => {
  renderWithProviders(<FollowUpList overdue={[]} upcoming={[]} />);
  expect(screen.getByText("No follow-ups due. You're up to date.")).toBeInTheDocument();
  expect(screen.queryByRole("list")).not.toBeInTheDocument();
});

test("overdue and upcoming follow-ups are grouped with their counts and dates", () => {
  renderWithProviders(
    <FollowUpList
      overdue={[
        activity({ description: "Send the contract", follow_up_date: "2026-12-01" }),
        activity({ description: "Call back", follow_up_date: "2026-12-02" }),
      ]}
      upcoming={[]}
    />,
  );
  const overdue = screen.getByRole("region", { name: /^Overdue/ });
  expect(within(overdue).getByRole("heading")).toHaveTextContent(/^Overdue\s*2$/);
  const items = within(overdue).getAllByRole("listitem");
  expect(items[0]).toHaveTextContent("Send the contract");
  expect(items[0]).toHaveTextContent("1 Dec 2026");
  expect(items[1]).toHaveTextContent("Call back");
  const upcoming = screen.getByRole("region", { name: /^Next 7 days/ });
  expect(within(upcoming).getByRole("heading")).toHaveTextContent(/^Next 7 days\s*0$/);
  expect(within(upcoming).getByText("None")).toBeInTheDocument();
});

test("each follow-up links to its deal, or else its contact", () => {
  renderWithProviders(
    <FollowUpList
      overdue={[]}
      upcoming={[
        activity({
          description: "Demo",
          follow_up_date: "2026-12-08",
          deal_id: 4,
          deal: { id: 4, name: "Fleet upgrade" },
        }),
        activity({
          description: "Check in",
          follow_up_date: "2026-12-09",
          contact: { id: 9, name: "Ana Silva" },
        }),
        activity({ description: "Orphan", follow_up_date: "2026-12-10", contact: null }),
      ]}
    />,
  );
  expect(screen.getByRole("link", { name: "Fleet upgrade" })).toHaveAttribute("href", "/deals/4");
  expect(screen.getByRole("link", { name: "Ana Silva" })).toHaveAttribute("href", "/contacts/9");
  const orphan = screen.getAllByRole("listitem")[2];
  expect(orphan).toHaveTextContent("Orphan");
  expect(within(orphan).queryByRole("link")).not.toBeInTheDocument();
});

test("ticking Done saves the follow-up as done", async () => {
  const entry = activity({
    id: 31,
    description: "Send the contract",
    follow_up_date: "2026-12-01",
  });
  const calls = mockFetch({
    "PATCH /activities/31": () => ({ ...entry, follow_up_done: true }),
  });
  renderWithProviders(<FollowUpList overdue={[entry]} upcoming={[]} />);
  await userEvent.click(screen.getByRole("checkbox", { name: "Done: Send the contract" }));
  await waitFor(() =>
    expect(calls).toContainEqual({
      method: "PATCH",
      path: "/activities/31",
      body: { follow_up_done: true },
    }),
  );
});
