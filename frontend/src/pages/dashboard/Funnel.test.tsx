import { screen, within } from "@testing-library/react";
import type { FunnelRow } from "../../api/types";
import { renderWithProviders } from "../../test/render";
import { Funnel } from "./Funnel";

const rows: FunnelRow[] = [
  { stage: "new", value_cents: 82_200_000, share: 1 },
  { stage: "qualified", value_cents: 63_875_000, share: 0.777 },
  { stage: "proposal", value_cents: 53_900_000, share: 0.656 },
  { stage: "negotiation", value_cents: 46_300_000, share: 0.563 },
  { stage: "won", value_cents: 34_700_000, share: 0.422 },
];

test("each stage is named, with its value and share as text", () => {
  renderWithProviders(<Funnel rows={rows} />);
  const items = screen.getAllByRole("listitem");
  expect(items.map((item) => item.textContent)).toEqual([
    "New$822,000 · 100%",
    "Qualified$638,750 · 78%",
    "Proposal$539,000 · 66%",
    "Negotiation$463,000 · 56%",
    "Won$347,000 · 42%",
  ]);
  // The stage name sits beside its color, so color isn't the only cue (A11Y-3).
  expect(within(items[2]).getByText("Proposal").querySelector("span[aria-hidden]")).not.toBeNull();
  expect(screen.getByText(/of the value that entered New was won\./)).toHaveTextContent(
    "42% of the value that entered New was won.",
  );
});

test("with no deals it shows the empty state", () => {
  renderWithProviders(
    <Funnel rows={rows.map((row) => ({ ...row, value_cents: 0, share: null }))} />,
  );
  expect(
    screen.getByText("No deals yet. The funnel fills in as deals move through the stages."),
  ).toBeInTheDocument();
});
