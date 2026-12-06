import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { StageBlock } from "../../api/types";
import { renderWithProviders } from "../../test/render";
import { PipelineByStage } from "./PipelineByStage";

const blocks: StageBlock[] = [
  { stage: "new", value_cents: 18_325_000, count: 6, share: 0.386, expected_cents: 1_832_500 },
  { stage: "qualified", value_cents: 9_975_000, count: 6, share: 0.21, expected_cents: 2_493_750 },
  { stage: "proposal", value_cents: 7_600_000, count: 5, share: 0.16, expected_cents: 3_800_000 },
  {
    stage: "negotiation",
    value_cents: 11_600_000,
    count: 1,
    share: 0.244,
    expected_cents: 8_700_000,
  },
];

test("each block names its stage and shows value, count, share and expected revenue as text", () => {
  renderWithProviders(<PipelineByStage blocks={blocks} onNewDeal={() => {}} />);
  const items = screen.getAllByRole("listitem");
  expect(items).toHaveLength(4);
  expect(items[0]).toHaveTextContent("New$183,250");
  expect(items[0]).toHaveTextContent("6 deals · 39%");
  expect(items[0]).toHaveTextContent("Expected $18,325");
  expect(items[3]).toHaveTextContent("1 deal · 24%");
  expect(within(items[2]).getByText("Proposal")).toBeInTheDocument();
});

test("blocks link to the Pipeline", () => {
  renderWithProviders(<PipelineByStage blocks={blocks} onNewDeal={() => {}} />);
  const link = screen.getByRole("link", { name: "Qualified: $99,750, open the pipeline" });
  expect(link).toHaveAttribute("href", "/pipeline");
  expect(screen.getByRole("link", { name: "Open pipeline" })).toHaveAttribute("href", "/pipeline");
});

test("with no open deals it offers New deal", async () => {
  const onNewDeal = vi.fn();
  renderWithProviders(
    <PipelineByStage
      blocks={blocks.map((b) => ({
        ...b,
        value_cents: 0,
        count: 0,
        share: null,
        expected_cents: 0,
      }))}
      onNewDeal={onNewDeal}
    />,
  );
  expect(screen.getByText("No open deals. Add a deal to start your pipeline.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "New deal" }));
  expect(onNewDeal).toHaveBeenCalled();
});

test("open deals worth nothing yet still show, with no share", () => {
  renderWithProviders(
    <PipelineByStage
      blocks={blocks.map((b) => ({ ...b, value_cents: 0, share: null, expected_cents: 0 }))}
      onNewDeal={() => {}}
    />,
  );
  const items = screen.getAllByRole("listitem");
  expect(items).toHaveLength(4);
  expect(items[0]).toHaveTextContent("New$0");
  expect(items[0]).toHaveTextContent("6 deals · –");
});
