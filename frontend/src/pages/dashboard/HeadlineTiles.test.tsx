import { render, screen } from "@testing-library/react";
import type { Headline } from "../../api/types";
import { HeadlineTiles } from "./HeadlineTiles";

const headline: Headline = {
  open_pipeline_cents: 47_500_000,
  open_deal_count: 18,
  expected_cents: 16_826_250,
  expected_share: 0.354,
  won_this_month_cents: 4_200_000,
  won_this_month_count: 2,
  won_last_month_cents: 3_100_000,
  win_rate: 0.667,
  won_count: 8,
  lost_count: 4,
};

/** Each tile's figure and note by its label, read from the terms and definitions in order. */
function tiles() {
  const terms = screen.getAllByRole("term");
  const definitions = screen.getAllByRole("definition");
  return Object.fromEntries(
    terms.map((term, index) => [
      term.textContent,
      {
        figure: definitions[2 * index].textContent,
        note: definitions[2 * index + 1].textContent,
      },
    ]),
  );
}

function tile(label: string) {
  return tiles()[label];
}

test("shows the four headline figures with their notes", () => {
  render(<HeadlineTiles headline={headline} />);
  expect(tile("Open pipeline")).toEqual({ figure: "$475,000", note: "18 open deals" });
  expect(tile("Expected revenue")).toEqual({
    figure: "$168,262.50",
    note: "35% of the open pipeline",
  });
  expect(tile("Revenue won this month")).toEqual({
    figure: "$42,000",
    note: "vs $31,000 last month",
  });
  expect(tile("Win rate, 12 months")).toEqual({ figure: "67%", note: "8 won, 4 lost" });
});

test("says deal for a single open deal", () => {
  render(<HeadlineTiles headline={{ ...headline, open_deal_count: 1 }} />);
  expect(tile("Open pipeline").note).toBe("1 open deal");
});

test("explains the shares that can't be worked out yet", () => {
  render(
    <HeadlineTiles
      headline={{
        ...headline,
        open_pipeline_cents: 0,
        open_deal_count: 0,
        expected_cents: 0,
        expected_share: null,
        win_rate: null,
        won_count: 0,
        lost_count: 0,
      }}
    />,
  );
  expect(tile("Open pipeline").note).toBe("0 open deals");
  expect(tile("Expected revenue").note).toBe("No open deals");
  expect(tile("Win rate, 12 months").note).toBe("No deals closed in 12 months");
});
