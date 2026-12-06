import { screen, within } from "@testing-library/react";
import type { DealSummary } from "../api/types";
import { renderWithProviders } from "../test/render";
import { DealList } from "./DealList";

function summary(extra: Partial<DealSummary> = {}): DealSummary {
  return {
    id: 1,
    name: "Fleet upgrade",
    stage: "proposal",
    value_cents: 1_250_000,
    probability: 50,
    close_date: null,
    is_late: false,
    ...extra,
  };
}

test("each deal links to its page with its stage and value", () => {
  renderWithProviders(<DealList deals={[summary({ id: 7 })]} />);
  expect(screen.getByRole("link", { name: "Fleet upgrade" })).toHaveAttribute("href", "/deals/7");
  const item = screen.getByRole("listitem");
  expect(within(item).getByText("Proposal")).toBeInTheDocument();
  expect(within(item).getByText("$12,500")).toBeInTheDocument();
});

test("a deal shows its close date, and Late when it is past", () => {
  renderWithProviders(<DealList deals={[summary({ close_date: "2026-11-30", is_late: true })]} />);
  const item = screen.getByRole("listitem");
  expect(item).toHaveTextContent("Close date 30 Nov 2026");
  expect(within(item).getByText("Late")).toBeInTheDocument();
});

test("a deal without a close date says so", () => {
  renderWithProviders(<DealList deals={[summary()]} />);
  const item = screen.getByRole("listitem");
  expect(item).toHaveTextContent("No close date");
  expect(within(item).queryByText("Late")).not.toBeInTheDocument();
});
